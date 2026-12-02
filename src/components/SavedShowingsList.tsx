"use client";

import type {
  ShowingRiskStatus,
  ShowingWithForecast,
} from "@/lib/showings/risk";

interface SavedShowingsListProps {
  showings: ShowingWithForecast[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
}

function getRiskBadge(status: ShowingRiskStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case "GOOD":
      return {
        label: "Good Conditions",
        classes: "border-emerald-200 bg-emerald-50 text-emerald-800",
      };
    case "CAUTION":
      return {
        label: "Caution",
        classes: "border-amber-200 bg-amber-50 text-amber-900",
      };
    case "HIGH_RISK":
      return {
        label: "High Weather Risk",
        classes: "border-rose-200 bg-rose-50 text-rose-800",
      };
    case "STALE_FORECAST":
      return {
        label: "Stale Forecast",
        classes: "border-amber-300 bg-amber-100/70 text-amber-900",
      };
    case "FORECAST_UNAVAILABLE":
      return {
        label: "Forecast Unavailable",
        classes: "border-stone-200 bg-stone-100 text-stone-600",
      };
  }
}

export function SavedShowingsList({
  showings,
  isLoading,
  error,
  onRetry,
}: SavedShowingsListProps) {
  return (
    <section
      aria-labelledby="saved-showings-heading"
      className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <div>
          <h2
            id="saved-showings-heading"
            className="text-base font-semibold text-stone-900"
          >
            Upcoming Saved Showings
          </h2>
          <p className="text-xs text-stone-500">
            Weather risk derived from the latest cached forecast
          </p>
        </div>
        <span className="text-xs font-medium text-stone-500">
          {showings.length} {showings.length === 1 ? "showing" : "showings"}
        </span>
      </div>

      {isLoading ? (
        <p className="py-6 text-center text-sm text-stone-500">
          Loading upcoming showings...
        </p>
      ) : error ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[36px] shrink-0 rounded-md border border-rose-300 bg-white px-3 py-1 font-semibold text-rose-900 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      ) : showings.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stone-200 bg-stone-50/50 py-8 px-4 text-center">
          <p className="text-sm font-medium text-stone-700">
            No upcoming showings yet.
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Save a planned showing to track its weather risk here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {showings.map((showing) => {
            const badge = getRiskBadge(showing.riskStatus);
            return (
              <article
                key={showing.id}
                className="rounded-lg border border-stone-200 bg-stone-50/40 p-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-stone-900 break-words">
                      {showing.propertyAddress}
                    </h3>
                    <p className="mt-0.5 text-xs text-stone-600">
                      {showing.city} • {showing.showingDate} •{" "}
                      {showing.timeSlot}
                    </p>
                    <p className="mt-0.5 text-xs text-stone-500">
                      Agent: {showing.agentName}
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shrink-0 ${badge.classes}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <div className="mt-2.5 border-t border-stone-200/70 pt-2">
                  <p className="text-xs leading-relaxed text-stone-700">
                    {showing.forecastSummary}
                  </p>
                  {showing.isStaleForecast && (
                    <p className="mt-1 text-[11px] font-medium text-amber-800">
                      Showing the latest available forecast. Weather data may be outdated.
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
