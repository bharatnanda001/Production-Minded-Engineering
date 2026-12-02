import { describe, expect, it, vi } from "vitest";
import { getCityConfig } from "@/lib/cities";
import { normalizeOpenMeteoForecast } from "@/lib/weather/normalize";
import type { OpenMeteoResponse } from "@/lib/weather/schemas";
import type {
  WeatherCacheRecord,
  WeatherCacheRepository,
} from "@/repositories/weather-cache.repository";
import {
  CACHE_TTL_MS,
  createWeatherService,
  WeatherServiceError,
} from "@/services/weather.service";

const NOW = new Date("2026-12-01T15:00:00Z"); // 10:00 AM EST in Toronto

const MOCK_OPEN_METEO: OpenMeteoResponse = {
  latitude: 43.7315,
  longitude: -79.7624,
  timezone: "America/Toronto",
  hourly: {
    time: ["2026-12-01T10:00", "2026-12-01T11:00"],
    temperature_2m: [12, 13],
    apparent_temperature: [11, 12],
    precipitation_probability: [5, 10],
    precipitation: [0, 0],
    rain: [0, 0],
    showers: [0, 0],
    weather_code: [0, 1],
    wind_speed_10m: [10, 12],
    wind_gusts_10m: [15, 18],
    cloud_cover: [10, 20],
  },
  daily: {
    time: ["2026-12-01"],
    weather_code: [0],
    temperature_2m_max: [14],
    temperature_2m_min: [4],
    precipitation_probability_max: [10],
    precipitation_sum: [0],
    wind_speed_10m_max: [12],
    wind_gusts_10m_max: [18],
  },
};

function makeCachedRecord(overrides: Partial<WeatherCacheRecord> = {}): WeatherCacheRecord {
  const brampton = getCityConfig("Brampton");
  return {
    id: "cache-1",
    city: "Brampton",
    latitude: brampton.latitude,
    longitude: brampton.longitude,
    forecastDate: "2026-12-01",
    forecastData: normalizeOpenMeteoForecast(MOCK_OPEN_METEO, brampton, NOW),
    fetchedAt: new Date(NOW.getTime() - 30 * 60 * 1000).toISOString(),
    expiresAt: new Date(NOW.getTime() + CACHE_TTL_MS - 30 * 60 * 1000).toISOString(),
    ...overrides,
  };
}

describe("weather service caching", () => {
  it("returns fresh cached data without calling upstream Open-Meteo", async () => {
    const repository: WeatherCacheRepository = {
      getLatestByCity: vi.fn().mockResolvedValue(makeCachedRecord()),
      upsertForecast: vi.fn(),
    };
    const fetchUpstream = vi.fn();

    const service = createWeatherService({
      repository,
      fetchUpstream,
      now: () => NOW,
    });

    const result = await service.getCityWeather("Brampton");

    expect(fetchUpstream).not.toHaveBeenCalled();
    expect(repository.upsertForecast).not.toHaveBeenCalled();
    expect(result.cache.isCached).toBe(true);
    expect(result.cache.isStale).toBe(false);
    expect(result.cache.source).toBe("cache");
  });

  it("refreshes from Open-Meteo and upserts when cache is expired", async () => {
    const expired = makeCachedRecord({
      expiresAt: new Date(NOW.getTime() - 60_000).toISOString(),
    });
    const repository: WeatherCacheRepository = {
      getLatestByCity: vi.fn().mockResolvedValue(expired),
      upsertForecast: vi.fn().mockResolvedValue(makeCachedRecord()),
    };
    const fetchUpstream = vi.fn().mockResolvedValue(MOCK_OPEN_METEO);

    const service = createWeatherService({
      repository,
      fetchUpstream,
      now: () => NOW,
    });

    const result = await service.getCityWeather("Brampton");

    expect(fetchUpstream).toHaveBeenCalledTimes(1);
    expect(repository.upsertForecast).toHaveBeenCalledTimes(1);
    expect(result.cache.isCached).toBe(false);
    expect(result.cache.isStale).toBe(false);
    expect(result.cache.source).toBe("open-meteo");
  });

  it("falls back to stale cache without overwriting it when upstream fails", async () => {
    const expired = makeCachedRecord({
      expiresAt: new Date(NOW.getTime() - 60_000).toISOString(),
    });
    const repository: WeatherCacheRepository = {
      getLatestByCity: vi.fn().mockResolvedValue(expired),
      upsertForecast: vi.fn(),
    };
    const fetchUpstream = vi.fn().mockRejectedValue(new Error("Open-Meteo 503"));

    const service = createWeatherService({
      repository,
      fetchUpstream,
      now: () => NOW,
    });

    const result = await service.getCityWeather("Brampton");

    expect(fetchUpstream).toHaveBeenCalledTimes(1);
    expect(repository.upsertForecast).not.toHaveBeenCalled();
    expect(result.cache.isCached).toBe(true);
    expect(result.cache.isStale).toBe(true);
    expect(result.cache.source).toBe("stale-cache");
    expect(result.cache.warning).toContain("outdated");
  });

  it("throws WeatherServiceError when no cache exists and upstream fails", async () => {
    const repository: WeatherCacheRepository = {
      getLatestByCity: vi.fn().mockResolvedValue(null),
      upsertForecast: vi.fn(),
    };
    const fetchUpstream = vi.fn().mockRejectedValue(new Error("Network error"));

    const service = createWeatherService({
      repository,
      fetchUpstream,
      now: () => NOW,
    });

    await expect(service.getCityWeather("Brampton")).rejects.toBeInstanceOf(
      WeatherServiceError
    );
  });

  it("deduplicates concurrent upstream requests for the same city", async () => {
    const repository: WeatherCacheRepository = {
      getLatestByCity: vi.fn().mockResolvedValue(null),
      upsertForecast: vi.fn().mockResolvedValue(makeCachedRecord()),
    };
    const fetchUpstream = vi.fn().mockImplementation(
      () =>
        new Promise<OpenMeteoResponse>((resolve) => {
          setTimeout(() => resolve(MOCK_OPEN_METEO), 20);
        })
    );

    const service = createWeatherService({
      repository,
      fetchUpstream,
      now: () => NOW,
    });

    const [a, b] = await Promise.all([
      service.getCityWeather("Brampton"),
      service.getCityWeather("Brampton"),
    ]);

    expect(fetchUpstream).toHaveBeenCalledTimes(1);
    expect(a.forecast.city).toBe("Brampton");
    expect(b.forecast.city).toBe("Brampton");
  });

  it("serves live upstream forecast even if Supabase cache read/write fails", async () => {
    const repository: WeatherCacheRepository = {
      getLatestByCity: vi.fn().mockRejectedValue(new Error("Supabase down")),
      upsertForecast: vi.fn().mockRejectedValue(new Error("Supabase down")),
    };
    const fetchUpstream = vi.fn().mockResolvedValue(MOCK_OPEN_METEO);

    const service = createWeatherService({
      repository,
      fetchUpstream,
      now: () => NOW,
    });

    const result = await service.getCityWeather("Brampton");
    expect(result.cache.source).toBe("open-meteo");
    expect(result.forecast.city).toBe("Brampton");
  });
});
