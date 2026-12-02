import type { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import { DEFAULT_CITY, isSupportedCity, SUPPORTED_CITIES } from "@/lib/cities";
import { generateRecommendations } from "@/lib/recommendations/engine";
import {
  getDefaultWeatherService,
  WeatherServiceError,
} from "@/services/weather.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawCity = searchParams.get("city");
  const forceRefresh = searchParams.get("refresh") === "1";

  const cityParam = rawCity ? rawCity.trim() : DEFAULT_CITY;

  if (!isSupportedCity(cityParam)) {
    return jsonError(
      "VALIDATION_ERROR",
      `Unsupported city. Supported cities: ${SUPPORTED_CITIES.join(", ")}.`,
      400
    );
  }

  try {
    const weatherService = getDefaultWeatherService();
    const result = await weatherService.getCityWeather(cityParam, {
      forceRefresh,
    });
    const recommendations = generateRecommendations(result.forecast);

    return jsonSuccess({
      city: result.city,
      daily: result.forecast.daily,
      recommendations,
      cache: result.cache,
      source: {
        provider: "Open-Meteo Forecast API",
        timezone: result.forecast.timezone,
      },
    });
  } catch (err) {
    if (err instanceof WeatherServiceError) {
      return jsonError("WEATHER_UNAVAILABLE", err.message, 503);
    }

    return jsonError(
      "INTERNAL_ERROR",
      "We couldn't refresh the forecast right now.",
      500
    );
  }
}
