"use client";

import { useState } from "react";
import type { ShowingRecommendation } from "@/lib/recommendations/engine";
import type { RecommendationClassification } from "@/lib/recommendations/scoring";
import type { ShowingTimeSlot } from "@/lib/slots";

interface RecommendationsListProps {
  recommendations: ShowingRecommendation[];
  onSelectSlotForShowing: (date: string, timeSlot: ShowingTimeSlot) => void;
}

function getClassificationBadgeClasses(
  classification: RecommendationClassification
): string {
  switch (classification) {
    case "Excellent":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "Good":
      return "border-amber-200 bg-amber-50 text-amber-900";
    case "Fair":
      return "border-orange-200 bg-orange-50 text-orange-800";
    case "Poor":
      return "border-rose-200 bg-rose-50 text-rose-800";
    case "Unavailable":
      return "border-stone-200 bg-stone-100 text-stone-600";
  }
}

function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const utcNoon = new Date(
    Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 12, 0, 0)
  );
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  }).format(utcNoon);
}

export function RecommendationsList({
  recommendations,
  onSelectSlotForShowing,
}: RecommendationsListProps) {
  const [showAll, setShowAll] = useState(false);

  const available = recommendations.filter((r) => r.available);
  const bestSlot = available[0] ?? null;
  const visibleSlots = showAll
    ? recommendations
    : recommendations.slice(0, 8);

  if (recommendations.length === 0) {
    return (
      <section
        aria-labelledby="recommendations-heading"
        className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs"
      >
        <h2
          id="recommendations-heading"
          className="text-base font-semibold text-stone-900"
        >
          Recommended Showing Slots
        </h2>
        <p className="mt-2 text-sm text-stone-600">
          No weather information is available for these dates yet.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="recommendations-heading"
      className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <div>
          <h2
            id="recommendations-heading"
            className="text-base font-semibold text-stone-900"
          >
            Recommended Showing Slots
          </h2>
          <p className="text-xs text-stone-500">
            Daytime windows (10 AM – 6 PM) ranked from best to worst
          </p>
        </div>
      </div>

      {bestSlot && (
        <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50/60 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center rounded-full border border-amber-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                Best Available Window
              </span>
              <h3 className="mt-1.5 text-base font-semibold text-stone-900">
                {bestSlot.weekday}, {formatDisplayDate(bestSlot.date)} •{" "}
                {bestSlot.timeSlot}
              </h3>
              <p className="mt-1 text-sm text-stone-700">
                {bestSlot.explanation}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <span className="block text-2xl font-bold leading-none text-stone-900">
                  {bestSlot.score}
                </span>
                <span className="text-[11px] font-medium text-stone-500">
                  / 100
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onSelectSlotForShowing(bestSlot.date, bestSlot.timeSlot)
                }
                className="min-h-[40px] rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
              >
                Plan This Slot
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {visibleSlots.map((slot, index) => (
          <div
            key={`${slot.date}-${slot.timeSlot}`}
            className="flex flex-col gap-2.5 rounded-lg border border-stone-200/80 bg-stone-50/40 p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-stone-400">
                  #{index + 1}
                </span>
                <span className="text-sm font-semibold text-stone-900">
                  {slot.weekday}, {formatDisplayDate(slot.date)}
                </span>
                <span className="text-sm font-medium text-stone-700">
                  {slot.timeSlot}
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getClassificationBadgeClasses(
                    slot.classification
                  )}`}
                >
                  {slot.classification}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                {slot.explanation}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 sm:justify-end shrink-0">
              {slot.available && slot.score !== null ? (
                <>
                  <div className="flex items-center gap-3 text-xs text-stone-600">
                    <span>
                      {slot.averageTemperatureC !== null
                        ? `${slot.averageTemperatureC}°C`
                        : "—"}
                    </span>
                    <span>
                      {slot.precipitationProbability !== null
                        ? `${slot.precipitationProbability}% rain`
                        : "—"}
                    </span>
                    <span>
                      {slot.windSpeedKmh !== null
                        ? `${slot.windSpeedKmh} km/h`
                        : "—"}
                    </span>
                  </div>
                  <span className="min-w-[42px] text-right text-sm font-bold text-stone-900">
                    {slot.score}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectSlotForShowing(slot.date, slot.timeSlot)
                    }
                    className="min-h-[36px] rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-800 hover:bg-stone-100"
                  >
                    Use
                  </button>
                </>
              ) : (
                <span className="text-xs font-medium text-stone-500">
                  Unavailable
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {recommendations.length > 8 && (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="min-h-[40px] rounded-lg border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            {showAll
              ? "Show Top 8 Slots"
              : `Show All ${recommendations.length} Slots`}
          </button>
        </div>
      )}
    </section>
  );
}
