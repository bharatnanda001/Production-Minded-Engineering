import type { CityName } from "@/lib/cities";

export type WeatherConditionCategory =
  | "clear"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "light_rain"
  | "moderate_rain"
  | "heavy_rain"
  | "snow"
  | "thunderstorm"
  | "unknown";

export interface HourlyForecastPoint {
  time: string;
  date: string;
  hour: number;
  temperatureC: number | null;
  apparentTemperatureC: number | null;
  precipitationProbability: number | null;
  precipitationMm: number | null;
  rainMm: number | null;
  showersMm: number | null;
  weatherCode: number | null;
  windSpeedKmh: number | null;
  windGustsKmh: number | null;
  cloudCoverPct: number | null;
}

export interface DailyForecastSummary {
  date: string;
  weekday: string;
  weatherCode: number | null;
  conditionLabel: string;
  conditionCategory: WeatherConditionCategory;
  tempMaxC: number | null;
  tempMinC: number | null;
  precipitationProbabilityMax: number | null;
  precipitationSumMm: number | null;
  windSpeedMaxKmh: number | null;
  windGustsMaxKmh: number | null;
}

export interface NormalizedForecast {
  city: CityName;
  latitude: number;
  longitude: number;
  timezone: "America/Toronto";
  generatedAt: string;
  daily: DailyForecastSummary[];
  hourly: HourlyForecastPoint[];
}
