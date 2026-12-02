import { WeatherIcon } from "@/components/WeatherIcon";
import type { DailyForecastSummary } from "@/types/weather";

interface WeeklyForecastProps {
  daily: DailyForecastSummary[];
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  }).format(utcNoon);
}

export function WeeklyForecast({ daily }: WeeklyForecastProps) {
  if (daily.length === 0) {
    return (
      <section
        aria-labelledby="weekly-forecast-heading"
        className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs"
      >
        <h2
          id="weekly-forecast-heading"
          className="text-base font-semibold text-stone-900"
        >
          7-Day Forecast
        </h2>
        <p className="mt-2 text-sm text-stone-600">
          No weather information is available for these dates yet.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="weekly-forecast-heading"
      className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <h2
          id="weekly-forecast-heading"
          className="text-base font-semibold text-stone-900"
        >
          7-Day Forecast
        </h2>
        <span className="text-xs text-stone-500">Toronto local time</span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-7">
        {daily.map((day) => (
          <div
            key={day.date}
            className="flex items-center justify-between gap-3 rounded-lg border border-stone-100 bg-stone-50/60 px-3 py-2.5 lg:flex-col lg:items-start lg:justify-between"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-stone-900">
                {day.weekday.slice(0, 3)}
              </p>
              <p className="text-xs text-stone-500">
                {formatShortDate(day.date)}
              </p>
            </div>

            <div className="flex items-center gap-2 lg:my-1">
              <WeatherIcon category={day.conditionCategory} className="h-5 w-5 shrink-0" />
              <span className="text-xs font-medium text-stone-700 truncate max-w-[110px] lg:max-w-none">
                {day.conditionLabel}
              </span>
            </div>

            <div className="text-right lg:text-left lg:w-full">
              <p className="text-sm font-semibold text-stone-900">
                {day.tempMaxC !== null ? `${Math.round(day.tempMaxC)}°` : "—"}
                <span className="font-normal text-stone-500">
                  {" "}
                  / {day.tempMinC !== null ? `${Math.round(day.tempMinC)}°` : "—"}
                </span>
              </p>
              <div className="mt-0.5 flex flex-wrap justify-end gap-x-2 text-[11px] text-stone-500 lg:justify-start">
                <span>
                  {day.precipitationProbabilityMax !== null
                    ? `${Math.round(day.precipitationProbabilityMax)}% rain`
                    : "— rain"}
                </span>
                {day.precipitationSumMm !== null && day.precipitationSumMm > 0 && (
                  <span>{day.precipitationSumMm.toFixed(1)}mm</span>
                )}
                <span>
                  {day.windSpeedMaxKmh !== null
                    ? `${Math.round(day.windSpeedMaxKmh)} km/h`
                    : "— km/h"}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
