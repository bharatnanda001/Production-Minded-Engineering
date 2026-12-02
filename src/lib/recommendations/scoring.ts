import type { WeatherConditionCategory } from "@/types/weather";

export type RecommendationClassification =
  | "Excellent"
  | "Good"
  | "Fair"
  | "Poor"
  | "Unavailable";

export interface SlotScoringInput {
  apparentTempC: number;
  usedAirTempFallback: boolean;
  precipitationProbability: number;
  windSpeedKmh: number;
  windGustsKmh: number | null;
  conditionCategory: WeatherConditionCategory;
  conditionLabel: string;
}

export interface SlotScoringBreakdown {
  score: number;
  classification: Exclude<RecommendationClassification, "Unavailable">;
  penalties: {
    precipitation: number;
    temperature: number;
    wind: number;
    condition: number;
    combinedPrecipCondition: number;
    fallbackUncertainty: number;
  };
}

export const MAX_COMBINED_PRECIP_AND_CONDITION_PENALTY = 45;
export const MAX_WIND_PENALTY = 28;

export function getPrecipitationPenalty(probabilityPct: number): number {
  const p = Math.max(0, Math.min(100, probabilityPct));
  if (p <= 10) return 0;
  if (p <= 30) return 5;
  if (p <= 50) return 15;
  if (p <= 70) return 25;
  return 35;
}

export function getApparentTemperaturePenalty(apparentTempC: number): number {
  const t = Math.round(apparentTempC);
  if (t >= 10 && t <= 25) return 0;
  if ((t >= 5 && t <= 9) || (t >= 26 && t <= 30)) return 8;
  if ((t >= 0 && t <= 4) || t > 30) return 18;
  return 25; // below 0°C
}

export function getWindPenalty(
  windSpeedKmh: number,
  windGustsKmh: number | null
): number {
  const speed = Math.max(0, Math.round(windSpeedKmh));
  let base = 0;
  if (speed <= 20) base = 0;
  else if (speed <= 30) base = 5;
  else if (speed <= 40) base = 12;
  else base = 20;

  let gustPenalty = 0;
  if (windGustsKmh !== null && Number.isFinite(windGustsKmh)) {
    const gusts = Math.round(windGustsKmh);
    if (gusts > 60) gustPenalty = 12;
    else if (gusts >= 46) gustPenalty = 6;
  }

  return Math.min(MAX_WIND_PENALTY, base + gustPenalty);
}

export function getConditionPenalty(
  category: WeatherConditionCategory
): number {
  switch (category) {
    case "thunderstorm":
      return 25;
    case "heavy_rain":
      return 25;
    case "snow":
      return 20;
    case "moderate_rain":
      return 15;
    case "light_rain":
      return 8;
    case "drizzle":
      return 6;
    case "fog":
      return 5;
    case "clear":
    case "cloudy":
    case "unknown":
      return 0;
  }
}

export function classifyScore(
  score: number
): Exclude<RecommendationClassification, "Unavailable"> {
  if (score >= 85) return "Excellent";
  if (score >= 70) return "Good";
  if (score >= 50) return "Fair";
  return "Poor";
}

/**
 * Computes a deterministic 0-100 showing suitability score from weather metrics.
 * Capping combined precipitation probability + weather condition penalties at 45
 * prevents double-counting the same rain/snow event.
 */
export function scoreSlotConditions(
  input: SlotScoringInput
): SlotScoringBreakdown {
  const precipitation = getPrecipitationPenalty(input.precipitationProbability);
  const condition = getConditionPenalty(input.conditionCategory);
  const combinedPrecipCondition = Math.min(
    MAX_COMBINED_PRECIP_AND_CONDITION_PENALTY,
    precipitation + condition
  );

  const temperature = getApparentTemperaturePenalty(input.apparentTempC);
  const wind = getWindPenalty(input.windSpeedKmh, input.windGustsKmh);
  const fallbackUncertainty = input.usedAirTempFallback ? 3 : 0;

  const rawScore =
    100 -
    combinedPrecipCondition -
    temperature -
    wind -
    fallbackUncertainty;

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  return {
    score,
    classification: classifyScore(score),
    penalties: {
      precipitation,
      temperature,
      wind,
      condition,
      combinedPrecipCondition,
      fallbackUncertainty,
    },
  };
}
