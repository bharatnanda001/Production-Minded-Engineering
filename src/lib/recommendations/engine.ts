import {
  getTimeSlotWindow,
  TIME_SLOT_WINDOWS,
  type ShowingTimeSlot,
} from "@/lib/slots";
import { getWeekdayFromIsoDate } from "@/lib/timezone";
import { interpretWmoCode } from "@/lib/weather/codes";
import {
  scoreSlotConditions,
  type RecommendationClassification,
} from "@/lib/recommendations/scoring";
import type {
  HourlyForecastPoint,
  NormalizedForecast,
  WeatherConditionCategory,
} from "@/types/weather";

export interface ShowingRecommendation {
  date: string;
  weekday: string;
  timeSlot: ShowingTimeSlot;
  available: boolean;
  score: number | null;
  classification: RecommendationClassification;
  averageTemperatureC: number | null;
  apparentTemperatureC: number | null;
  precipitationProbability: number | null;
  windSpeedKmh: number | null;
  windGustsKmh: number | null;
  conditionLabel: string;
  explanation: string;
}

const CONDITION_SEVERITY: Record<WeatherConditionCategory, number> = {
  thunderstorm: 9,
  heavy_rain: 8,
  snow: 7,
  moderate_rain: 6,
  light_rain: 5,
  drizzle: 4,
  fog: 3,
  cloudy: 2,
  clear: 1,
  unknown: 0,
};

function average(values: number[]): number {
  const sum = values.reduce((acc, v) => acc + v, 0);
  return sum / values.length;
}

function describeWind(windKmh: number, gustsKmh: number | null): string {
  const roundedWind = Math.round(windKmh);
  if (gustsKmh !== null && Math.round(gustsKmh) > 45) {
    return `gusty winds (${roundedWind} km/h, gusts ${Math.round(gustsKmh)} km/h)`;
  }
  if (roundedWind <= 20) return "light winds";
  if (roundedWind <= 30) return `moderate winds (${roundedWind} km/h)`;
  if (roundedWind <= 40) return `strong winds (${roundedWind} km/h)`;
  return `very strong winds (${roundedWind} km/h)`;
}

function buildExplanation(params: {
  classification: Exclude<RecommendationClassification, "Unavailable">;
  conditionLabel: string;
  averageTempC: number;
  apparentTempC: number;
  precipProb: number;
  windKmh: number;
  gustsKmh: number | null;
}): string {
  const tempDisplay = `${Math.round(params.averageTempC)}°C`;
  const feelsLikeDiff = Math.abs(
    Math.round(params.averageTempC) - Math.round(params.apparentTempC)
  );
  const tempPhrase =
    feelsLikeDiff >= 3
      ? `around ${tempDisplay} (feels like ${Math.round(params.apparentTempC)}°C)`
      : `around ${tempDisplay}`;

  const windPhrase = describeWind(params.windKmh, params.gustsKmh);
  const rainPhrase =
    params.precipProb <= 10
      ? `only a ${params.precipProb}% chance of rain`
      : `a ${params.precipProb}% chance of rain`;

  return `${params.classification} — ${params.conditionLabel}, ${tempPhrase}, with ${windPhrase} and ${rainPhrase}.`;
}

function pickWorstCondition(points: readonly HourlyForecastPoint[]): {
  category: WeatherConditionCategory;
  label: string;
} {
  let worstCategory: WeatherConditionCategory = "unknown";
  let worstLabel = "Unavailable";
  let worstSeverity = -1;

  for (const pt of points) {
    const interpreted = interpretWmoCode(pt.weatherCode);
    const severity = CONDITION_SEVERITY[interpreted.category];
    if (severity > worstSeverity) {
      worstSeverity = severity;
      worstCategory = interpreted.category;
      worstLabel = interpreted.label;
    }
  }

  return { category: worstCategory, label: worstLabel };
}

export function evaluateDaySlot(
  date: string,
  timeSlot: ShowingTimeSlot,
  hourlyPoints: readonly HourlyForecastPoint[]
): ShowingRecommendation {
  const window = getTimeSlotWindow(timeSlot);
  const weekday = getWeekdayFromIsoDate(date);

  const slotHours = hourlyPoints.filter(
    (pt) =>
      pt.date === date &&
      pt.hour >= window.startHour &&
      pt.hour < window.endHour
  );

  // Require full 2-hour coverage so partial/missing days are not scored as safe.
  const requiredHourCount = window.endHour - window.startHour;
  if (slotHours.length < requiredHourCount) {
    return {
      date,
      weekday,
      timeSlot,
      available: false,
      score: null,
      classification: "Unavailable",
      averageTemperatureC: null,
      apparentTemperatureC: null,
      precipitationProbability: null,
      windSpeedKmh: null,
      windGustsKmh: null,
      conditionLabel: "Unavailable",
      explanation:
        "Insufficient hourly forecast data to evaluate this time slot.",
    };
  }

  const airTemps = slotHours
    .map((h) => h.temperatureC)
    .filter((v): v is number => v !== null);
  const apparentTemps = slotHours
    .map((h) => h.apparentTemperatureC)
    .filter((v): v is number => v !== null);
  const precipProbs = slotHours
    .map((h) => h.precipitationProbability)
    .filter((v): v is number => v !== null);
  const winds = slotHours
    .map((h) => h.windSpeedKmh)
    .filter((v): v is number => v !== null);
  const gusts = slotHours
    .map((h) => h.windGustsKmh)
    .filter((v): v is number => v !== null);

  const hasTemp = apparentTemps.length === requiredHourCount || airTemps.length === requiredHourCount;
  const hasPrecip = precipProbs.length === requiredHourCount;
  const hasWind = winds.length === requiredHourCount;

  if (!hasTemp || !hasPrecip || !hasWind) {
    return {
      date,
      weekday,
      timeSlot,
      available: false,
      score: null,
      classification: "Unavailable",
      averageTemperatureC: null,
      apparentTemperatureC: null,
      precipitationProbability: null,
      windSpeedKmh: null,
      windGustsKmh: null,
      conditionLabel: "Unavailable",
      explanation:
        "Missing core hourly weather metrics for this time slot.",
    };
  }

  const usedAirTempFallback = apparentTemps.length < requiredHourCount;
  const avgAirTemp =
    airTemps.length > 0 ? average(airTemps) : average(apparentTemps);
  const avgApparentTemp = usedAirTempFallback
    ? avgAirTemp
    : average(apparentTemps);
  const avgPrecipProb = Math.round(average(precipProbs));
  const avgWind = Math.round(average(winds));
  const maxGusts = gusts.length > 0 ? Math.round(Math.max(...gusts)) : null;

  const { category, label } = pickWorstCondition(slotHours);
  const breakdown = scoreSlotConditions({
    apparentTempC: avgApparentTemp,
    usedAirTempFallback,
    precipitationProbability: avgPrecipProb,
    windSpeedKmh: avgWind,
    windGustsKmh: maxGusts,
    conditionCategory: category,
    conditionLabel: label,
  });

  return {
    date,
    weekday,
    timeSlot,
    available: true,
    score: breakdown.score,
    classification: breakdown.classification,
    averageTemperatureC: Math.round(avgAirTemp),
    apparentTemperatureC: Math.round(avgApparentTemp),
    precipitationProbability: avgPrecipProb,
    windSpeedKmh: avgWind,
    windGustsKmh: maxGusts,
    conditionLabel: label,
    explanation: buildExplanation({
      classification: breakdown.classification,
      conditionLabel: label,
      averageTempC: avgAirTemp,
      apparentTempC: avgApparentTemp,
      precipProb: avgPrecipProb,
      windKmh: avgWind,
      gustsKmh: maxGusts,
    }),
  };
}

/**
 * Deterministic comparator:
 * 1. Available before unavailable
 * 2. Higher score
 * 3. Lower precipitation probability
 * 4. Lower wind speed
 * 5. Earlier date
 * 6. Earlier time slot
 */
export function compareRecommendations(
  a: ShowingRecommendation,
  b: ShowingRecommendation
): number {
  if (a.available !== b.available) {
    return a.available ? -1 : 1;
  }
  if (!a.available && !b.available) {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;
    return (
      getTimeSlotWindow(a.timeSlot).order - getTimeSlotWindow(b.timeSlot).order
    );
  }

  const scoreDiff = (b.score ?? -1) - (a.score ?? -1);
  if (scoreDiff !== 0) return scoreDiff;

  const precipDiff =
    (a.precipitationProbability ?? 999) - (b.precipitationProbability ?? 999);
  if (precipDiff !== 0) return precipDiff;

  const windDiff = (a.windSpeedKmh ?? 999) - (b.windSpeedKmh ?? 999);
  if (windDiff !== 0) return windDiff;

  const dateCmp = a.date.localeCompare(b.date);
  if (dateCmp !== 0) return dateCmp;

  return (
    getTimeSlotWindow(a.timeSlot).order - getTimeSlotWindow(b.timeSlot).order
  );
}

/**
 * Generates and ranks all daytime showing slot recommendations across the 7-day forecast.
 */
export function generateRecommendations(
  forecast: NormalizedForecast
): ShowingRecommendation[] {
  const results: ShowingRecommendation[] = [];

  for (const day of forecast.daily) {
    for (const slot of TIME_SLOT_WINDOWS) {
      results.push(evaluateDaySlot(day.date, slot.label, forecast.hourly));
    }
  }

  return results.sort(compareRecommendations);
}
