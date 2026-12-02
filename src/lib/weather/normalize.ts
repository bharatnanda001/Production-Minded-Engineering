import type { CityConfig } from "@/lib/cities";
import {
  getWeekdayFromIsoDate,
  parseOpenMeteoLocalTimestamp,
} from "@/lib/timezone";
import { interpretWmoCode } from "@/lib/weather/codes";
import type { OpenMeteoResponse } from "@/lib/weather/schemas";
import type {
  DailyForecastSummary,
  HourlyForecastPoint,
  NormalizedForecast,
} from "@/types/weather";

function valueAt(arr: readonly (number | null)[], index: number): number | null {
  const val = arr[index];
  if (val === undefined || val === null || !Number.isFinite(val)) {
    return null;
  }
  return val;
}

/**
 * Normalizes a validated Open-Meteo response into deterministic daily and hourly
 * structures localized to America/Toronto.
 */
export function normalizeOpenMeteoForecast(
  raw: OpenMeteoResponse,
  city: CityConfig,
  generatedAt: Date = new Date()
): NormalizedForecast {
  const daily: DailyForecastSummary[] = [];

  for (let i = 0; i < raw.daily.time.length; i++) {
    const date = raw.daily.time[i];
    if (!date) continue;

    const weatherCode = valueAt(raw.daily.weather_code, i);
    const interpretation = interpretWmoCode(weatherCode);

    daily.push({
      date,
      weekday: getWeekdayFromIsoDate(date),
      weatherCode,
      conditionLabel: interpretation.label,
      conditionCategory: interpretation.category,
      tempMaxC: valueAt(raw.daily.temperature_2m_max, i),
      tempMinC: valueAt(raw.daily.temperature_2m_min, i),
      precipitationProbabilityMax: valueAt(
        raw.daily.precipitation_probability_max,
        i
      ),
      precipitationSumMm: valueAt(raw.daily.precipitation_sum, i),
      windSpeedMaxKmh: valueAt(raw.daily.wind_speed_10m_max, i),
      windGustsMaxKmh: valueAt(raw.daily.wind_gusts_10m_max, i),
    });
  }

  const hourly: HourlyForecastPoint[] = [];

  for (let i = 0; i < raw.hourly.time.length; i++) {
    const timeStr = raw.hourly.time[i];
    if (!timeStr) continue;

    const parsedTime = parseOpenMeteoLocalTimestamp(timeStr);
    if (!parsedTime) continue;

    hourly.push({
      time: timeStr,
      date: parsedTime.date,
      hour: parsedTime.hour,
      temperatureC: valueAt(raw.hourly.temperature_2m, i),
      apparentTemperatureC: valueAt(raw.hourly.apparent_temperature, i),
      precipitationProbability: valueAt(
        raw.hourly.precipitation_probability,
        i
      ),
      precipitationMm: valueAt(raw.hourly.precipitation, i),
      rainMm: valueAt(raw.hourly.rain, i),
      showersMm: valueAt(raw.hourly.showers, i),
      weatherCode: valueAt(raw.hourly.weather_code, i),
      windSpeedKmh: valueAt(raw.hourly.wind_speed_10m, i),
      windGustsKmh: valueAt(raw.hourly.wind_gusts_10m, i),
      cloudCoverPct: valueAt(raw.hourly.cloud_cover, i),
    });
  }

  return {
    city: city.name,
    latitude: city.latitude,
    longitude: city.longitude,
    timezone: "America/Toronto",
    generatedAt: generatedAt.toISOString(),
    daily,
    hourly,
  };
}
