import "server-only";
import { getCityConfig, type CityConfig, type CityName } from "@/lib/cities";
import { getTorontoTodayDateString } from "@/lib/timezone";
import { fetchOpenMeteoForecast } from "@/lib/weather/client";
import { normalizeOpenMeteoForecast } from "@/lib/weather/normalize";
import type { OpenMeteoResponse } from "@/lib/weather/schemas";
import {
  createWeatherCacheRepository,
  type WeatherCacheRecord,
  type WeatherCacheRepository,
} from "@/repositories/weather-cache.repository";
import type { NormalizedForecast } from "@/types/weather";

export const CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours

export interface WeatherCacheMetadata {
  isCached: boolean;
  isStale: boolean;
  source: "cache" | "open-meteo" | "stale-cache";
  fetchedAt: string;
  expiresAt: string;
  warning?: string;
}

export interface WeatherServiceResult {
  city: CityConfig;
  forecast: NormalizedForecast;
  cache: WeatherCacheMetadata;
}

export class WeatherServiceError extends Error {
  readonly code = "WEATHER_UNAVAILABLE" as const;

  constructor(message: string) {
    super(message);
    this.name = "WeatherServiceError";
  }
}

export interface WeatherServiceDeps {
  repository: WeatherCacheRepository;
  fetchUpstream: (city: CityConfig) => Promise<OpenMeteoResponse>;
  now?: () => Date;
}

export function isCacheFresh(
  record: WeatherCacheRecord,
  now: Date
): boolean {
  const expiresAtMs = Date.parse(record.expiresAt);
  if (Number.isNaN(expiresAtMs)) {
    return false;
  }
  const todayToronto = getTorontoTodayDateString(now);
  return expiresAtMs > now.getTime() && record.forecastDate === todayToronto;
}

export function createWeatherService(deps: WeatherServiceDeps) {
  const inFlightRequests = new Map<CityName, Promise<WeatherServiceResult>>();
  const getNow = deps.now ?? (() => new Date());

  async function resolveCityWeather(
    cityName: CityName,
    forceRefresh = false
  ): Promise<WeatherServiceResult> {
    const city = getCityConfig(cityName);
    const now = getNow();

    let cached: WeatherCacheRecord | null = null;
    try {
      cached = await deps.repository.getLatestByCity(cityName);
    } catch {
      // If Supabase is temporarily unavailable, proceed to upstream fetch.
      cached = null;
    }

    if (!forceRefresh && cached && isCacheFresh(cached, now)) {
      return {
        city,
        forecast: cached.forecastData,
        cache: {
          isCached: true,
          isStale: false,
          source: "cache",
          fetchedAt: cached.fetchedAt,
          expiresAt: cached.expiresAt,
        },
      };
    }

    try {
      const raw = await deps.fetchUpstream(city);
      const normalized = normalizeOpenMeteoForecast(raw, city, now);
      const fetchedAt = now.toISOString();
      const expiresAt = new Date(now.getTime() + CACHE_TTL_MS).toISOString();
      const forecastDate = getTorontoTodayDateString(now);

      try {
        await deps.repository.upsertForecast({
          city: cityName,
          latitude: city.latitude,
          longitude: city.longitude,
          forecastDate,
          forecastData: normalized,
          fetchedAt,
          expiresAt,
        });
      } catch {
        // Persistence failure should not break serving a valid live forecast.
      }

      return {
        city,
        forecast: normalized,
        cache: {
          isCached: false,
          isStale: false,
          source: "open-meteo",
          fetchedAt,
          expiresAt,
        },
      };
    } catch {
      if (cached) {
        return {
          city,
          forecast: cached.forecastData,
          cache: {
            isCached: true,
            isStale: true,
            source: "stale-cache",
            fetchedAt: cached.fetchedAt,
            expiresAt: cached.expiresAt,
            warning:
              "Showing the latest available forecast. Weather data may be outdated.",
          },
        };
      }

      throw new WeatherServiceError(
        "We couldn't refresh the forecast right now."
      );
    }
  }

  return {
    getCityWeather(
      cityName: CityName,
      options: { forceRefresh?: boolean } = {}
    ): Promise<WeatherServiceResult> {
      const existing = inFlightRequests.get(cityName);
      if (existing) {
        return existing;
      }

      const promise = resolveCityWeather(
        cityName,
        options.forceRefresh ?? false
      ).finally(() => {
        inFlightRequests.delete(cityName);
      });

      inFlightRequests.set(cityName, promise);
      return promise;
    },
  };
}

let defaultService: ReturnType<typeof createWeatherService> | null = null;

export function getDefaultWeatherService() {
  if (!defaultService) {
    defaultService = createWeatherService({
      repository: createWeatherCacheRepository(),
      fetchUpstream: (city) => fetchOpenMeteoForecast(city),
    });
  }
  return defaultService;
}
