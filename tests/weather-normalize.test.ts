import { describe, expect, it } from "vitest";
import { getCityConfig } from "@/lib/cities";
import { normalizeOpenMeteoForecast } from "@/lib/weather/normalize";
import type { OpenMeteoResponse } from "@/lib/weather/schemas";

describe("normalizeOpenMeteoForecast", () => {
  it("normalizes daily and hourly entries and preserves null missing values", () => {
    const toronto = getCityConfig("Toronto");
    const fixture: OpenMeteoResponse = {
      latitude: 43.6532,
      longitude: -79.3832,
      timezone: "America/Toronto",
      hourly: {
        time: ["2026-12-01T10:00", "2026-12-01T11:00"],
        temperature_2m: [14.2, null],
        apparent_temperature: [13.0, null],
        precipitation_probability: [10, null],
        precipitation: [0, null],
        rain: [0, null],
        showers: [0, null],
        weather_code: [0, 3],
        wind_speed_10m: [11, 15],
        wind_gusts_10m: [18, null],
        cloud_cover: [10, 80],
      },
      daily: {
        time: ["2026-12-01"],
        weather_code: [0],
        temperature_2m_max: [16],
        temperature_2m_min: [5],
        precipitation_probability_max: [10],
        precipitation_sum: [0],
        wind_speed_10m_max: [15],
        wind_gusts_10m_max: [22],
      },
    };

    const normalized = normalizeOpenMeteoForecast(
      fixture,
      toronto,
      new Date("2026-12-01T15:00:00Z")
    );

    expect(normalized.city).toBe("Toronto");
    expect(normalized.timezone).toBe("America/Toronto");
    expect(normalized.daily).toHaveLength(1);
    expect(normalized.daily[0]).toMatchObject({
      date: "2026-12-01",
      weekday: "Tuesday",
      conditionLabel: "Clear sky",
      conditionCategory: "clear",
      tempMaxC: 16,
      tempMinC: 5,
    });

    expect(normalized.hourly).toHaveLength(2);
    expect(normalized.hourly[0]?.hour).toBe(10);
    expect(normalized.hourly[1]?.temperatureC).toBeNull();
    expect(normalized.hourly[1]?.precipitationProbability).toBeNull();
    expect(normalized.hourly[1]?.windGustsKmh).toBeNull();
  });
});
