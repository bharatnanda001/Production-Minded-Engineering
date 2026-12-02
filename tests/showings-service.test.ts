import { describe, expect, it, vi } from "vitest";
import { getCityConfig } from "@/lib/cities";
import type {
  ShowingRecord,
  ShowingsRepository,
} from "@/repositories/showings.repository";
import {
  createShowingsService,
  ShowingValidationError,
} from "@/services/showings.service";
import type { WeatherServiceResult } from "@/services/weather.service";

const NOW = new Date("2026-12-01T15:00:00Z"); // 10:00 AM EST in Toronto (2026-12-01)

function makeWeatherResult(options: {
  isStale?: boolean;
  weatherCode?: number;
  precipProb?: number;
  apparentTemp?: number;
  windKmh?: number;
} = {}): WeatherServiceResult {
  const toronto = getCityConfig("Toronto");
  const code = options.weatherCode ?? 0;
  const precip = options.precipProb ?? 5;
  const temp = options.apparentTemp ?? 16;
  const wind = options.windKmh ?? 10;

  return {
    city: toronto,
    forecast: {
      city: "Toronto",
      latitude: toronto.latitude,
      longitude: toronto.longitude,
      timezone: "America/Toronto",
      generatedAt: NOW.toISOString(),
      daily: [],
      hourly: [
        {
          time: "2026-12-02T10:00",
          date: "2026-12-02",
          hour: 10,
          temperatureC: temp,
          apparentTemperatureC: temp,
          precipitationProbability: precip,
          precipitationMm: 0,
          rainMm: 0,
          showersMm: 0,
          weatherCode: code,
          windSpeedKmh: wind,
          windGustsKmh: wind + 5,
          cloudCoverPct: 10,
        },
        {
          time: "2026-12-02T11:00",
          date: "2026-12-02",
          hour: 11,
          temperatureC: temp,
          apparentTemperatureC: temp,
          precipitationProbability: precip,
          precipitationMm: 0,
          rainMm: 0,
          showersMm: 0,
          weatherCode: code,
          windSpeedKmh: wind,
          windGustsKmh: wind + 5,
          cloudCoverPct: 10,
        },
      ],
    },
    cache: {
      isCached: true,
      isStale: options.isStale ?? false,
      source: options.isStale ? "stale-cache" : "cache",
      fetchedAt: NOW.toISOString(),
      expiresAt: NOW.toISOString(),
    },
  };
}

function makeShowingRecord(
  overrides: Partial<ShowingRecord> = {}
): ShowingRecord {
  return {
    id: "showing-1",
    propertyAddress: "123 King St W",
    city: "Toronto",
    showingDate: "2026-12-02",
    timeSlot: "10 AM - 12 PM",
    agentName: "Alex Morgan",
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    ...overrides,
  };
}

describe("showings service", () => {
  it("creates a valid showing", async () => {
    const created = makeShowingRecord();
    const repository: ShowingsRepository = {
      listUpcoming: vi.fn(),
      create: vi.fn().mockResolvedValue(created),
    };
    const service = createShowingsService({
      repository,
      getCityWeather: vi.fn(),
      now: () => NOW,
    });

    const result = await service.createShowing({
      propertyAddress: "  123 King St W  ",
      city: "Toronto",
      showingDate: "2026-12-02",
      timeSlot: "10 AM - 12 PM",
      agentName: "  Alex Morgan ",
    });

    expect(repository.create).toHaveBeenCalledWith({
      propertyAddress: "123 King St W",
      city: "Toronto",
      showingDate: "2026-12-02",
      timeSlot: "10 AM - 12 PM",
      agentName: "Alex Morgan",
    });
    expect(result.id).toBe("showing-1");
  });

  it("rejects an unsupported city", async () => {
    const repository: ShowingsRepository = {
      listUpcoming: vi.fn(),
      create: vi.fn(),
    };
    const service = createShowingsService({
      repository,
      getCityWeather: vi.fn(),
      now: () => NOW,
    });

    await expect(
      service.createShowing({
        propertyAddress: "123 King St W",
        city: "Hamilton",
        showingDate: "2026-12-02",
        timeSlot: "10 AM - 12 PM",
        agentName: "Alex Morgan",
      })
    ).rejects.toBeInstanceOf(ShowingValidationError);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it("rejects an invalid time slot", async () => {
    const repository: ShowingsRepository = {
      listUpcoming: vi.fn(),
      create: vi.fn(),
    };
    const service = createShowingsService({
      repository,
      getCityWeather: vi.fn(),
      now: () => NOW,
    });

    await expect(
      service.createShowing({
        propertyAddress: "123 King St W",
        city: "Toronto",
        showingDate: "2026-12-02",
        timeSlot: "8 PM - 10 PM",
        agentName: "Alex Morgan",
      })
    ).rejects.toBeInstanceOf(ShowingValidationError);
  });

  it("rejects a past date in Toronto timezone", async () => {
    const repository: ShowingsRepository = {
      listUpcoming: vi.fn(),
      create: vi.fn(),
    };
    const service = createShowingsService({
      repository,
      getCityWeather: vi.fn(),
      now: () => NOW,
    });

    await expect(
      service.createShowing({
        propertyAddress: "123 King St W",
        city: "Toronto",
        showingDate: "2026-11-30",
        timeSlot: "10 AM - 12 PM",
        agentName: "Alex Morgan",
      })
    ).rejects.toBeInstanceOf(ShowingValidationError);
  });

  it("evaluates GOOD, CAUTION, HIGH_RISK, STALE_FORECAST, and FORECAST_UNAVAILABLE", async () => {
    const repository: ShowingsRepository = {
      listUpcoming: vi.fn().mockResolvedValue([
        makeShowingRecord({ id: "s-good", showingDate: "2026-12-02" }),
        makeShowingRecord({ id: "s-unavail", showingDate: "2026-12-15" }),
      ]),
      create: vi.fn(),
    };

    const goodService = createShowingsService({
      repository,
      getCityWeather: vi.fn().mockResolvedValue(makeWeatherResult()),
      now: () => NOW,
    });
    const goodList = await goodService.listUpcomingShowings();
    expect(goodList[0]?.riskStatus).toBe("GOOD");
    expect(goodList[1]?.riskStatus).toBe("FORECAST_UNAVAILABLE");
    expect(goodList[1]?.forecastSummary).toBe("Forecast not available yet");

    const staleService = createShowingsService({
      repository: {
        listUpcoming: vi.fn().mockResolvedValue([makeShowingRecord()]),
        create: vi.fn(),
      },
      getCityWeather: vi
        .fn()
        .mockResolvedValue(makeWeatherResult({ isStale: true })),
      now: () => NOW,
    });
    const staleList = await staleService.listUpcomingShowings();
    expect(staleList[0]?.riskStatus).toBe("STALE_FORECAST");
    expect(staleList[0]?.isStaleForecast).toBe(true);

    const cautionService = createShowingsService({
      repository: {
        listUpcoming: vi.fn().mockResolvedValue([makeShowingRecord()]),
        create: vi.fn(),
      },
      getCityWeather: vi.fn().mockResolvedValue(
        makeWeatherResult({
          weatherCode: 61,
          precipProb: 55,
          apparentTemp: 8,
          windKmh: 15,
        })
      ),
      now: () => NOW,
    });
    const cautionList = await cautionService.listUpcomingShowings();
    expect(cautionList[0]?.riskStatus).toBe("CAUTION");

    const highRiskService = createShowingsService({
      repository: {
        listUpcoming: vi.fn().mockResolvedValue([makeShowingRecord()]),
        create: vi.fn(),
      },
      getCityWeather: vi.fn().mockResolvedValue(
        makeWeatherResult({
          weatherCode: 95,
          precipProb: 90,
          apparentTemp: -4,
          windKmh: 45,
        })
      ),
      now: () => NOW,
    });
    const highRiskList = await highRiskService.listUpcomingShowings();
    expect(highRiskList[0]?.riskStatus).toBe("HIGH_RISK");
  });
});
