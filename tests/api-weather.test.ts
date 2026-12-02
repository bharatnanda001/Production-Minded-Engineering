import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCityConfig } from "@/lib/cities";
import type { WeatherServiceResult } from "@/services/weather.service";

const mockGetCityWeather = vi.fn();

vi.mock("@/services/weather.service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/services/weather.service")>();
  return {
    ...actual,
    getDefaultWeatherService: () => ({
      getCityWeather: mockGetCityWeather,
    }),
  };
});

import { GET } from "@/app/api/weather/route";
import { WeatherServiceError } from "@/services/weather.service";

describe("GET /api/weather", () => {
  beforeEach(() => {
    mockGetCityWeather.mockReset();
  });

  it("returns 400 VALIDATION_ERROR for an unsupported city", async () => {
    const req = new NextRequest("http://localhost/api/weather?city=Ottawa");
    const res = await GET(req);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 200 with forecast, recommendations, and cache metadata", async () => {
    const brampton = getCityConfig("Brampton");
    const mockResult: WeatherServiceResult = {
      city: brampton,
      forecast: {
        city: "Brampton",
        latitude: brampton.latitude,
        longitude: brampton.longitude,
        timezone: "America/Toronto",
        generatedAt: "2026-12-01T15:00:00Z",
        daily: [
          {
            date: "2026-12-01",
            weekday: "Tuesday",
            weatherCode: 0,
            conditionLabel: "Clear sky",
            conditionCategory: "clear",
            tempMaxC: 15,
            tempMinC: 6,
            precipitationProbabilityMax: 10,
            precipitationSumMm: 0,
            windSpeedMaxKmh: 12,
            windGustsMaxKmh: 18,
          },
        ],
        hourly: [
          {
            time: "2026-12-01T10:00",
            date: "2026-12-01",
            hour: 10,
            temperatureC: 14,
            apparentTemperatureC: 14,
            precipitationProbability: 5,
            precipitationMm: 0,
            rainMm: 0,
            showersMm: 0,
            weatherCode: 0,
            windSpeedKmh: 10,
            windGustsKmh: 15,
            cloudCoverPct: 10,
          },
          {
            time: "2026-12-01T11:00",
            date: "2026-12-01",
            hour: 11,
            temperatureC: 15,
            apparentTemperatureC: 15,
            precipitationProbability: 5,
            precipitationMm: 0,
            rainMm: 0,
            showersMm: 0,
            weatherCode: 0,
            windSpeedKmh: 10,
            windGustsKmh: 15,
            cloudCoverPct: 10,
          },
        ],
      },
      cache: {
        isCached: true,
        isStale: false,
        source: "cache",
        fetchedAt: "2026-12-01T14:00:00Z",
        expiresAt: "2026-12-01T17:00:00Z",
      },
    };
    mockGetCityWeather.mockResolvedValue(mockResult);

    const req = new NextRequest("http://localhost/api/weather?city=Brampton");
    const res = await GET(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.city.name).toBe("Brampton");
    expect(body.data.daily).toHaveLength(1);
    expect(body.data.recommendations[0]).toMatchObject({
      timeSlot: "10 AM - 12 PM",
      score: 100,
      classification: "Excellent",
    });
    expect(body.data.cache.source).toBe("cache");
  });

  it("returns 503 WEATHER_UNAVAILABLE when weather service fails without cache", async () => {
    mockGetCityWeather.mockRejectedValue(
      new WeatherServiceError("We couldn't refresh the forecast right now.")
    );

    const req = new NextRequest("http://localhost/api/weather?city=Toronto");
    const res = await GET(req);
    const body = await res.json();

    expect(res.status).toBe(503);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("WEATHER_UNAVAILABLE");
  });
});
