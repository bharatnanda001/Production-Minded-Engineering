import { evaluateDaySlot } from "@/lib/recommendations/engine";
import type { RecommendationClassification } from "@/lib/recommendations/scoring";
import type { ShowingRecord } from "@/repositories/showings.repository";
import type { WeatherServiceResult } from "@/services/weather.service";

export type ShowingRiskStatus =
  | "GOOD"
  | "CAUTION"
  | "HIGH_RISK"
  | "FORECAST_UNAVAILABLE"
  | "STALE_FORECAST";

export interface ShowingWithForecast extends ShowingRecord {
  riskStatus: ShowingRiskStatus;
  forecastSummary: string;
  score: number | null;
  classification: RecommendationClassification | null;
  averageTemperatureC: number | null;
  precipitationProbability: number | null;
  windSpeedKmh: number | null;
  isStaleForecast: boolean;
  forecastFetchedAt: string | null;
}

export function evaluateShowingRisk(
  showing: ShowingRecord,
  weatherResult: WeatherServiceResult | null
): ShowingWithForecast {
  if (!weatherResult) {
    return {
      ...showing,
      riskStatus: "FORECAST_UNAVAILABLE",
      forecastSummary: "Forecast not available yet",
      score: null,
      classification: null,
      averageTemperatureC: null,
      precipitationProbability: null,
      windSpeedKmh: null,
      isStaleForecast: false,
      forecastFetchedAt: null,
    };
  }

  const slotEval = evaluateDaySlot(
    showing.showingDate,
    showing.timeSlot,
    weatherResult.forecast.hourly
  );

  if (!slotEval.available || slotEval.score === null) {
    return {
      ...showing,
      riskStatus: "FORECAST_UNAVAILABLE",
      forecastSummary: "Forecast not available yet",
      score: null,
      classification: null,
      averageTemperatureC: null,
      precipitationProbability: null,
      windSpeedKmh: null,
      isStaleForecast: weatherResult.cache.isStale,
      forecastFetchedAt: weatherResult.cache.fetchedAt,
    };
  }

  let riskStatus: ShowingRiskStatus;
  if (weatherResult.cache.isStale) {
    riskStatus = "STALE_FORECAST";
  } else if (slotEval.score >= 70) {
    riskStatus = "GOOD";
  } else if (slotEval.score >= 50) {
    riskStatus = "CAUTION";
  } else {
    riskStatus = "HIGH_RISK";
  }

  return {
    ...showing,
    riskStatus,
    forecastSummary: slotEval.explanation,
    score: slotEval.score,
    classification: slotEval.classification,
    averageTemperatureC: slotEval.averageTemperatureC,
    precipitationProbability: slotEval.precipitationProbability,
    windSpeedKmh: slotEval.windSpeedKmh,
    isStaleForecast: weatherResult.cache.isStale,
    forecastFetchedAt: weatherResult.cache.fetchedAt,
  };
}
