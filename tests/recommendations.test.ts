import { describe, expect, it } from "vitest";
import {
  evaluateDaySlot,
  generateRecommendations,
} from "@/lib/recommendations/engine";
import {
  MAX_COMBINED_PRECIP_AND_CONDITION_PENALTY,
  scoreSlotConditions,
} from "@/lib/recommendations/scoring";
import type { HourlyForecastPoint, NormalizedForecast } from "@/types/weather";

function makeHour(
  date: string,
  hour: number,
  overrides: Partial<HourlyForecastPoint> = {}
): HourlyForecastPoint {
  const padded = String(hour).padStart(2, "0");
  return {
    time: `${date}T${padded}:00`,
    date,
    hour,
    temperatureC: 18,
    apparentTemperatureC: 18,
    precipitationProbability: 5,
    precipitationMm: 0,
    rainMm: 0,
    showersMm: 0,
    weatherCode: 0,
    windSpeedKmh: 10,
    windGustsKmh: 15,
    cloudCoverPct: 10,
    ...overrides,
  };
}

function makeSlotHours(
  date: string,
  startHour: number,
  overrides: Partial<HourlyForecastPoint> = {}
): HourlyForecastPoint[] {
  return [
    makeHour(date, startHour, overrides),
    makeHour(date, startHour + 1, overrides),
  ];
}

describe("recommendation scoring", () => {
  describe("temperature", () => {
    it("gives 0 penalty for ideal apparent temperature (18°C)", () => {
      const res = scoreSlotConditions({
        apparentTempC: 18,
        usedAirTempFallback: false,
        precipitationProbability: 0,
        windSpeedKmh: 10,
        windGustsKmh: 15,
        conditionCategory: "clear",
        conditionLabel: "Clear sky",
      });
      expect(res.penalties.temperature).toBe(0);
      expect(res.score).toBe(100);
      expect(res.classification).toBe("Excellent");
    });

    it("penalizes cold weather (2°C) by 18 points", () => {
      const res = scoreSlotConditions({
        apparentTempC: 2,
        usedAirTempFallback: false,
        precipitationProbability: 0,
        windSpeedKmh: 10,
        windGustsKmh: 15,
        conditionCategory: "clear",
        conditionLabel: "Clear sky",
      });
      expect(res.penalties.temperature).toBe(18);
      expect(res.score).toBe(82);
      expect(res.classification).toBe("Good");
    });

    it("penalizes extreme heat (33°C) by 18 points", () => {
      const res = scoreSlotConditions({
        apparentTempC: 33,
        usedAirTempFallback: false,
        precipitationProbability: 0,
        windSpeedKmh: 10,
        windGustsKmh: 15,
        conditionCategory: "clear",
        conditionLabel: "Clear sky",
      });
      expect(res.penalties.temperature).toBe(18);
      expect(res.score).toBe(82);
    });

    it("penalizes freezing conditions (-5°C) by 25 points", () => {
      const res = scoreSlotConditions({
        apparentTempC: -5,
        usedAirTempFallback: false,
        precipitationProbability: 0,
        windSpeedKmh: 10,
        windGustsKmh: 15,
        conditionCategory: "clear",
        conditionLabel: "Clear sky",
      });
      expect(res.penalties.temperature).toBe(25);
      expect(res.score).toBe(75);
    });
  });

  describe("precipitation", () => {
    it("gives 0 penalty for dry weather (5%)", () => {
      const res = scoreSlotConditions({
        apparentTempC: 18,
        usedAirTempFallback: false,
        precipitationProbability: 5,
        windSpeedKmh: 10,
        windGustsKmh: 15,
        conditionCategory: "clear",
        conditionLabel: "Clear sky",
      });
      expect(res.penalties.precipitation).toBe(0);
    });

    it("penalizes low rain probability (20%) by 5 points", () => {
      const res = scoreSlotConditions({
        apparentTempC: 18,
        usedAirTempFallback: false,
        precipitationProbability: 20,
        windSpeedKmh: 10,
        windGustsKmh: 15,
        conditionCategory: "cloudy",
        conditionLabel: "Partly cloudy",
      });
      expect(res.penalties.precipitation).toBe(5);
      expect(res.score).toBe(95);
    });

    it("penalizes high rain probability (80%) by 35 points", () => {
      const res = scoreSlotConditions({
        apparentTempC: 18,
        usedAirTempFallback: false,
        precipitationProbability: 80,
        windSpeedKmh: 10,
        windGustsKmh: 15,
        conditionCategory: "cloudy",
        conditionLabel: "Overcast",
      });
      expect(res.penalties.precipitation).toBe(35);
      expect(res.score).toBe(65);
      expect(res.classification).toBe("Fair");
    });
  });

  describe("wind", () => {
    it("gives 0 penalty for light wind (12 km/h)", () => {
      const res = scoreSlotConditions({
        apparentTempC: 18,
        usedAirTempFallback: false,
        precipitationProbability: 0,
        windSpeedKmh: 12,
        windGustsKmh: 20,
        conditionCategory: "clear",
        conditionLabel: "Clear sky",
      });
      expect(res.penalties.wind).toBe(0);
    });

    it("penalizes strong wind (35 km/h) by 12 points", () => {
      const res = scoreSlotConditions({
        apparentTempC: 18,
        usedAirTempFallback: false,
        precipitationProbability: 0,
        windSpeedKmh: 35,
        windGustsKmh: 40,
        conditionCategory: "clear",
        conditionLabel: "Clear sky",
      });
      expect(res.penalties.wind).toBe(12);
      expect(res.score).toBe(88);
    });

    it("adds gust penalty for extreme wind gusts (65 km/h) and caps wind penalty", () => {
      const res = scoreSlotConditions({
        apparentTempC: 18,
        usedAirTempFallback: false,
        precipitationProbability: 0,
        windSpeedKmh: 45,
        windGustsKmh: 65,
        conditionCategory: "clear",
        conditionLabel: "Clear sky",
      });
      expect(res.penalties.wind).toBe(28);
      expect(res.score).toBe(72);
    });
  });

  describe("weather conditions", () => {
    it("scores clear sky and cloudy conditions with 0 condition penalty", () => {
      const clear = evaluateDaySlot(
        "2026-12-01",
        "10 AM - 12 PM",
        makeSlotHours("2026-12-01", 10, { weatherCode: 0 })
      );
      const cloudy = evaluateDaySlot(
        "2026-12-01",
        "10 AM - 12 PM",
        makeSlotHours("2026-12-01", 10, { weatherCode: 3 })
      );
      expect(clear.score).toBe(100);
      expect(cloudy.score).toBe(100);
    });

    it("penalizes moderate rain, snow, and thunderstorms appropriately", () => {
      const rain = evaluateDaySlot(
        "2026-12-01",
        "12 PM - 2 PM",
        makeSlotHours("2026-12-01", 12, {
          weatherCode: 63,
          precipitationProbability: 60,
        })
      );
      const snow = evaluateDaySlot(
        "2026-12-01",
        "12 PM - 2 PM",
        makeSlotHours("2026-12-01", 12, {
          weatherCode: 73,
          apparentTemperatureC: -2,
          temperatureC: 0,
          precipitationProbability: 60,
        })
      );
      const storm = evaluateDaySlot(
        "2026-12-01",
        "12 PM - 2 PM",
        makeSlotHours("2026-12-01", 12, {
          weatherCode: 95,
          precipitationProbability: 85,
          windSpeedKmh: 38,
        })
      );

      expect(rain.score).toBeLessThan(70);
      expect(snow.score).toBeLessThan(50);
      expect(storm.score).toBeLessThan(50);
      expect(storm.classification).toBe("Poor");
    });
  });

  describe("combined conditions and data completeness", () => {
    it("caps combined precipitation probability and rain condition penalty", () => {
      const res = scoreSlotConditions({
        apparentTempC: 16,
        usedAirTempFallback: false,
        precipitationProbability: 90, // 35
        windSpeedKmh: 10,
        windGustsKmh: 15,
        conditionCategory: "heavy_rain", // 25 -> raw 60, capped at 45
        conditionLabel: "Heavy rain",
      });
      expect(res.penalties.combinedPrecipCondition).toBe(
        MAX_COMBINED_PRECIP_AND_CONDITION_PENALTY
      );
      expect(res.score).toBe(55);
    });

    it("scores rain + strong wind and cold + rain severely", () => {
      const rainWind = evaluateDaySlot(
        "2026-12-01",
        "2 PM - 4 PM",
        makeSlotHours("2026-12-01", 14, {
          weatherCode: 65,
          precipitationProbability: 80,
          windSpeedKmh: 38,
          windGustsKmh: 55,
        })
      );
      const coldRain = evaluateDaySlot(
        "2026-12-01",
        "2 PM - 4 PM",
        makeSlotHours("2026-12-01", 14, {
          weatherCode: 63,
          precipitationProbability: 75,
          apparentTemperatureC: 2,
          temperatureC: 4,
        })
      );

      expect(rainWind.score).toBeLessThan(50);
      expect(coldRain.score).toBeLessThan(50);
    });

    it("marks slot unavailable when hourly data is insufficient or core metrics are missing", () => {
      const oneHourOnly = evaluateDaySlot("2026-12-01", "10 AM - 12 PM", [
        makeHour("2026-12-01", 10),
      ]);
      expect(oneHourOnly.available).toBe(false);
      expect(oneHourOnly.score).toBeNull();
      expect(oneHourOnly.classification).toBe("Unavailable");

      const missingCore = evaluateDaySlot(
        "2026-12-01",
        "10 AM - 12 PM",
        makeSlotHours("2026-12-01", 10, {
          precipitationProbability: null,
        })
      );
      expect(missingCore.available).toBe(false);
      expect(missingCore.score).toBeNull();
    });
  });

  describe("deterministic ranking", () => {
    it("ranks best slot first, resolves ties deterministically, and clamps scores 0-100", () => {
      const forecast: NormalizedForecast = {
        city: "Toronto",
        latitude: 43.6532,
        longitude: -79.3832,
        timezone: "America/Toronto",
        generatedAt: "2026-12-01T12:00:00Z",
        daily: [
          {
            date: "2026-12-01",
            weekday: "Tuesday",
            weatherCode: 63,
            conditionLabel: "Moderate rain",
            conditionCategory: "moderate_rain",
            tempMaxC: 8,
            tempMinC: 2,
            precipitationProbabilityMax: 80,
            precipitationSumMm: 10,
            windSpeedMaxKmh: 35,
            windGustsMaxKmh: 50,
          },
          {
            date: "2026-12-02",
            weekday: "Wednesday",
            weatherCode: 0,
            conditionLabel: "Clear sky",
            conditionCategory: "clear",
            tempMaxC: 16,
            tempMinC: 8,
            precipitationProbabilityMax: 10,
            precipitationSumMm: 0,
            windSpeedMaxKmh: 15,
            windGustsMaxKmh: 20,
          },
        ],
        hourly: [
          // Day 1: stormy/cold
          ...makeSlotHours("2026-12-01", 10, {
            weatherCode: 95,
            apparentTemperatureC: -4,
            precipitationProbability: 95,
            windSpeedKmh: 45,
            windGustsKmh: 70,
          }),
          // Day 2: 10-12 has 10% precip, 15 km/h wind -> score 100
          ...makeSlotHours("2026-12-02", 10, {
            weatherCode: 0,
            apparentTemperatureC: 16,
            precipitationProbability: 10,
            windSpeedKmh: 15,
          }),
          // Day 2: 12-2 has 5% precip, 10 km/h wind -> score 100 (beats 10-12 on lower precip!)
          ...makeSlotHours("2026-12-02", 12, {
            weatherCode: 0,
            apparentTemperatureC: 16,
            precipitationProbability: 5,
            windSpeedKmh: 10,
          }),
        ],
      };

      const ranked = generateRecommendations(forecast);
      expect(ranked.length).toBe(8);

      // Best slot: Day 2 12 PM - 2 PM (score 100, 5% precip)
      expect(ranked[0]).toMatchObject({
        date: "2026-12-02",
        timeSlot: "12 PM - 2 PM",
        score: 100,
        available: true,
      });

      // Second best: Day 2 10 AM - 12 PM (score 100, 10% precip)
      expect(ranked[1]).toMatchObject({
        date: "2026-12-02",
        timeSlot: "10 AM - 12 PM",
        score: 100,
        available: true,
      });

      // All available scores clamped 0..100
      for (const rec of ranked) {
        if (rec.available) {
          expect(rec.score).toBeGreaterThanOrEqual(0);
          expect(rec.score).toBeLessThanOrEqual(100);
        } else {
          expect(rec.score).toBeNull();
        }
      }
    });
  });
});
