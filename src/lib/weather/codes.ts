import type { WeatherConditionCategory } from "@/types/weather";

export interface WmoWeatherInterpretation {
  label: string;
  category: WeatherConditionCategory;
}

const WMO_CODE_MAP: Record<number, WmoWeatherInterpretation> = {
  0: { label: "Clear sky", category: "clear" },
  1: { label: "Mainly clear", category: "clear" },
  2: { label: "Partly cloudy", category: "cloudy" },
  3: { label: "Overcast", category: "cloudy" },
  45: { label: "Fog", category: "fog" },
  48: { label: "Depositing rime fog", category: "fog" },
  51: { label: "Light drizzle", category: "drizzle" },
  53: { label: "Moderate drizzle", category: "drizzle" },
  55: { label: "Dense drizzle", category: "drizzle" },
  56: { label: "Light freezing drizzle", category: "snow" },
  57: { label: "Dense freezing drizzle", category: "snow" },
  61: { label: "Light rain", category: "light_rain" },
  63: { label: "Moderate rain", category: "moderate_rain" },
  65: { label: "Heavy rain", category: "heavy_rain" },
  66: { label: "Light freezing rain", category: "snow" },
  67: { label: "Heavy freezing rain", category: "heavy_rain" },
  71: { label: "Light snow", category: "snow" },
  73: { label: "Moderate snow", category: "snow" },
  75: { label: "Heavy snow", category: "snow" },
  77: { label: "Snow grains", category: "snow" },
  80: { label: "Light rain showers", category: "light_rain" },
  81: { label: "Moderate rain showers", category: "moderate_rain" },
  82: { label: "Violent rain showers", category: "heavy_rain" },
  85: { label: "Light snow showers", category: "snow" },
  86: { label: "Heavy snow showers", category: "snow" },
  95: { label: "Thunderstorm", category: "thunderstorm" },
  96: { label: "Thunderstorm with slight hail", category: "thunderstorm" },
  99: { label: "Thunderstorm with heavy hail", category: "thunderstorm" },
};

export function interpretWmoCode(
  code: number | null
): WmoWeatherInterpretation {
  if (code === null || !Number.isFinite(code)) {
    return { label: "Unavailable", category: "unknown" };
  }
  return WMO_CODE_MAP[code] ?? { label: "Mixed conditions", category: "unknown" };
}
