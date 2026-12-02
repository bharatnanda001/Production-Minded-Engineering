import { describe, expect, it, vi } from "vitest";
import {
  CITY_CONFIGS,
  SUPPORTED_CITIES,
  type CityName,
} from "@/lib/cities";
import { generateRecommendations } from "@/lib/recommendations/engine";
import type { OpenMeteoResponse } from "@/lib/weather/schemas";
import type {
  ShowingRecord,
  ShowingsRepository,
} from "@/repositories/showings.repository";
import type {
  UpsertWeatherCacheInput,
  WeatherCacheRecord,
  WeatherCacheRepository,
} from "@/repositories/weather-cache.repository";
import { createShowingsService } from "@/services/showings.service";
import {
  CACHE_TTL_MS,
  createWeatherService,
} from "@/services/weather.service";

const NOW = new Date("2026-12-01T15:00:00Z"); // 10:00 AM EST Toronto

function build7DayOpenMeteoFixture(
  lat: number,
  lon: number,
  badDayIndex?: number
): OpenMeteoResponse {
  const days = [
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
    "2026-12-04",
    "2026-12-05",
    "2026-12-06",
    "2026-12-07",
  ];

  const hourlyTime: string[] = [];
  const temp: number[] = [];
  const apparent: number[] = [];
  const precipProb: number[] = [];
  const precip: number[] = [];
  const rain: number[] = [];
  const showers: number[] = [];
  const code: number[] = [];
  const wind: number[] = [];
  const gusts: number[] = [];
  const cloud: number[] = [];

  days.forEach((day, idx) => {
    const isBad = idx === badDayIndex;
    for (let h = 10; h <= 17; h++) {
      hourlyTime.push(`${day}T${String(h).padStart(2, "0")}:00`);
      temp.push(isBad ? 1 : 15);
      apparent.push(isBad ? -3 : 15);
      precipProb.push(isBad ? 90 : 10);
      precip.push(isBad ? 6 : 0);
      rain.push(isBad ? 6 : 0);
      showers.push(0);
      code.push(isBad ? 95 : 0);
      wind.push(isBad ? 45 : 12);
      gusts.push(isBad ? 65 : 18);
      cloud.push(isBad ? 95 : 10);
    }
  });

  return {
    latitude: lat,
    longitude: lon,
    timezone: "America/Toronto",
    hourly: {
      time: hourlyTime,
      temperature_2m: temp,
      apparent_temperature: apparent,
      precipitation_probability: precipProb,
      precipitation: precip,
      rain: rain,
      showers: showers,
      weather_code: code,
      wind_speed_10m: wind,
      wind_gusts_10m: gusts,
      cloud_cover: cloud,
    },
    daily: {
      time: days,
      weather_code: days.map((_, i) => (i === badDayIndex ? 95 : 0)),
      temperature_2m_max: days.map((_, i) => (i === badDayIndex ? 2 : 16)),
      temperature_2m_min: days.map((_, i) => (i === badDayIndex ? -4 : 6)),
      precipitation_probability_max: days.map((_, i) =>
        i === badDayIndex ? 90 : 10
      ),
      precipitation_sum: days.map((_, i) => (i === badDayIndex ? 15 : 0)),
      wind_speed_10m_max: days.map((_, i) => (i === badDayIndex ? 45 : 14)),
      wind_gusts_10m_max: days.map((_, i) => (i === badDayIndex ? 65 : 20)),
    },
  };
}

function createInMemoryRepos() {
  const cacheStore = new Map<string, WeatherCacheRecord>();
  const showingsStore: ShowingRecord[] = [];

  const weatherRepo: WeatherCacheRepository = {
    async getLatestByCity(city: CityName) {
      return cacheStore.get(city) ?? null;
    },
    async upsertForecast(input: UpsertWeatherCacheInput) {
      const record: WeatherCacheRecord = {
        id: `cache-${input.city}`,
        ...input,
      };
      cacheStore.set(input.city, record);
      return record;
    },
  };

  const showingsRepo: ShowingsRepository = {
    async listUpcoming(fromDateToronto: string) {
      return showingsStore.filter((s) => s.showingDate >= fromDateToronto);
    },
    async create(input) {
      const record: ShowingRecord = {
        id: `showing-${showingsStore.length + 1}`,
        ...input,
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
      };
      showingsStore.push(record);
      return record;
    },
  };

  return { cacheStore, showingsStore, weatherRepo, showingsRepo };
}

describe("end-to-end integration QA", () => {
  it("supports all 6 GTA cities with 7-day forecasts and 28 ranked daytime slots", async () => {
    const { weatherRepo } = createInMemoryRepos();
    const fetchUpstream = vi.fn(async (city) =>
      build7DayOpenMeteoFixture(city.latitude, city.longitude)
    );
    const weatherService = createWeatherService({
      repository: weatherRepo,
      fetchUpstream,
      now: () => NOW,
    });

    expect(SUPPORTED_CITIES).toHaveLength(6);

    for (const cityConfig of CITY_CONFIGS) {
      const res = await weatherService.getCityWeather(cityConfig.name);
      expect(res.city.latitude).toBe(cityConfig.latitude);
      expect(res.city.longitude).toBe(cityConfig.longitude);
      expect(res.forecast.daily).toHaveLength(7);

      const recs = generateRecommendations(res.forecast);
      expect(recs).toHaveLength(28);
      expect(recs[0]?.score).toBe(100);
      expect(recs[0]?.classification).toBe("Excellent");
    }

    expect(fetchUpstream).toHaveBeenCalledTimes(6);

    // Second pass hits fresh cache with zero upstream calls
    for (const cityName of SUPPORTED_CITIES) {
      const cached = await weatherService.getCityWeather(cityName);
      expect(cached.cache.isCached).toBe(true);
      expect(cached.cache.source).toBe("cache");
    }
    expect(fetchUpstream).toHaveBeenCalledTimes(6);
  });

  it("propagates stale cache and weather risk into saved showings end-to-end", async () => {
    const { cacheStore, weatherRepo, showingsRepo } = createInMemoryRepos();
    let currentTime = NOW;
    let shouldFailUpstream = false;

    const weatherService = createWeatherService({
      repository: weatherRepo,
      fetchUpstream: async (city) => {
        if (shouldFailUpstream) {
          throw new Error("Upstream outage");
        }
        // Day index 2 (2026-12-03) has severe storm
        return build7DayOpenMeteoFixture(city.latitude, city.longitude, 2);
      },
      now: () => currentTime,
    });

    const showingsService = createShowingsService({
      repository: showingsRepo,
      getCityWeather: (city) => weatherService.getCityWeather(city),
      now: () => currentTime,
    });

    await showingsService.createShowing({
      propertyAddress: "100 Main St",
      city: "Milton",
      showingDate: "2026-12-02",
      timeSlot: "10 AM - 12 PM",
      agentName: "Alex Morgan",
    });

    await showingsService.createShowing({
      propertyAddress: "200 Storm Ave",
      city: "Milton",
      showingDate: "2026-12-03",
      timeSlot: "2 PM - 4 PM",
      agentName: "Alex Morgan",
    });

    await showingsService.createShowing({
      propertyAddress: "300 Future Blvd",
      city: "Milton",
      showingDate: "2026-12-20",
      timeSlot: "12 PM - 2 PM",
      agentName: "Alex Morgan",
    });

    // Fresh forecast pass
    const freshList = await showingsService.listUpcomingShowings();
    expect(freshList).toHaveLength(3);
    expect(freshList[0]?.riskStatus).toBe("GOOD");
    expect(freshList[1]?.riskStatus).toBe("HIGH_RISK");
    expect(freshList[2]?.riskStatus).toBe("FORECAST_UNAVAILABLE");
    expect(freshList[2]?.forecastSummary).toBe("Forecast not available yet");

    // Advance time past 3h TTL and simulate upstream failure -> STALE_FORECAST
    currentTime = new Date(NOW.getTime() + CACHE_TTL_MS + 60_000);
    shouldFailUpstream = true;
    expect(cacheStore.has("Milton")).toBe(true);

    const staleList = await showingsService.listUpcomingShowings();
    expect(staleList[0]?.riskStatus).toBe("STALE_FORECAST");
    expect(staleList[0]?.isStaleForecast).toBe(true);
    expect(staleList[2]?.riskStatus).toBe("FORECAST_UNAVAILABLE");
  });
});
