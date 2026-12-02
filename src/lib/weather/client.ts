import type { CityConfig } from "@/lib/cities";
import { TORONTO_TIMEZONE } from "@/lib/timezone";
import {
  openMeteoResponseSchema,
  type OpenMeteoResponse,
} from "@/lib/weather/schemas";

export const OPEN_METEO_BASE_URL = "https://api.open-meteo.com/v1/forecast";

const HOURLY_FIELDS = [
  "temperature_2m",
  "apparent_temperature",
  "precipitation_probability",
  "precipitation",
  "rain",
  "showers",
  "weather_code",
  "wind_speed_10m",
  "wind_gusts_10m",
  "cloud_cover",
].join(",");

const DAILY_FIELDS = [
  "weather_code",
  "temperature_2m_max",
  "temperature_2m_min",
  "precipitation_probability_max",
  "precipitation_sum",
  "wind_speed_10m_max",
  "wind_gusts_10m_max",
].join(",");

export type WeatherClientErrorCode =
  | "TIMEOUT"
  | "RATE_LIMITED"
  | "UPSTREAM_HTTP_ERROR"
  | "INVALID_JSON"
  | "VALIDATION_ERROR"
  | "NETWORK_ERROR";

export class WeatherClientError extends Error {
  readonly code: WeatherClientErrorCode;
  readonly status?: number;

  constructor(
    code: WeatherClientErrorCode,
    message: string,
    status?: number
  ) {
    super(message);
    this.name = "WeatherClientError";
    this.code = code;
    this.status = status;
  }
}

export interface FetchWeatherOptions {
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

export function buildOpenMeteoUrl(city: CityConfig): string {
  const params = new URLSearchParams({
    latitude: city.latitude.toString(),
    longitude: city.longitude.toString(),
    hourly: HOURLY_FIELDS,
    daily: DAILY_FIELDS,
    timezone: TORONTO_TIMEZONE,
    forecast_days: "7",
  });

  return `${OPEN_METEO_BASE_URL}?${params.toString()}`;
}

/**
 * Fetches 7-day hourly + daily weather data from Open-Meteo and validates
 * the payload with Zod before returning.
 */
export async function fetchOpenMeteoForecast(
  city: CityConfig,
  options: FetchWeatherOptions = {}
): Promise<OpenMeteoResponse> {
  const timeoutMs = options.timeoutMs ?? 8000;
  const fetchFn = options.fetchFn ?? fetch;
  const url = buildOpenMeteoUrl(city);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetchFn(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new WeatherClientError(
        "TIMEOUT",
        `Open-Meteo request timed out after ${timeoutMs}ms for ${city.name}.`
      );
    }
    throw new WeatherClientError(
      "NETWORK_ERROR",
      `Failed to reach Open-Meteo for ${city.name}: ${
        err instanceof Error ? err.message : "Unknown network error"
      }`
    );
  } finally {
    clearTimeout(timeoutId);
  }

  if (response.status === 429) {
    throw new WeatherClientError(
      "RATE_LIMITED",
      "Open-Meteo rate limit exceeded.",
      429
    );
  }

  if (!response.ok) {
    throw new WeatherClientError(
      "UPSTREAM_HTTP_ERROR",
      `Open-Meteo returned HTTP ${response.status} for ${city.name}.`,
      response.status
    );
  }

  let rawJson: unknown;
  try {
    rawJson = await response.json();
  } catch {
    throw new WeatherClientError(
      "INVALID_JSON",
      `Open-Meteo returned malformed JSON for ${city.name}.`
    );
  }

  const parsed = openMeteoResponseSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new WeatherClientError(
      "VALIDATION_ERROR",
      `Open-Meteo payload failed schema validation for ${city.name}: ${parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}`
    );
  }

  return parsed.data;
}
