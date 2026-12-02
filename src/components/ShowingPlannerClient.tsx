"use client";

import { useCallback, useEffect, useState } from "react";
import { CitySelector } from "@/components/CitySelector";
import { RecommendationsList } from "@/components/RecommendationsList";
import { SavedShowingsList } from "@/components/SavedShowingsList";
import { SaveShowingForm } from "@/components/SaveShowingForm";
import { WeeklyForecast } from "@/components/WeeklyForecast";
import { DEFAULT_CITY, getCityConfig, type CityName } from "@/lib/cities";
import type { ShowingRecommendation } from "@/lib/recommendations/engine";
import type { ShowingWithForecast } from "@/lib/showings/risk";
import type { ShowingTimeSlot } from "@/lib/slots";
import type { WeatherCacheMetadata } from "@/services/weather.service";
import type { DailyForecastSummary } from "@/types/weather";

interface WeatherApiPayload {
  city: { name: CityName; region: string };
  daily: DailyForecastSummary[];
  recommendations: ShowingRecommendation[];
  cache: WeatherCacheMetadata;
}

interface ShowingPlannerClientProps {
  todayToronto: string;
  torontoFormattedDate: string;
}

export function ShowingPlannerClient({
  todayToronto,
  torontoFormattedDate,
}: ShowingPlannerClientProps) {
  const [selectedCity, setSelectedCity] = useState<CityName>(DEFAULT_CITY);
  const [weatherData, setWeatherData] = useState<WeatherApiPayload | null>(null);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [showings, setShowings] = useState<ShowingWithForecast[]>([]);
  const [showingsLoading, setShowingsLoading] = useState<boolean>(true);
  const [showingsError, setShowingsError] = useState<string | null>(null);

  const [prefilledDate, setPrefilledDate] = useState<string | null>(null);
  const [prefilledSlot, setPrefilledSlot] = useState<ShowingTimeSlot | null>(
    null
  );

  const loadWeather = useCallback(
    async (city: CityName, forceRefresh = false) => {
      setWeatherLoading(true);
      setWeatherError(null);
      try {
        const query = forceRefresh
          ? `/api/weather?city=${encodeURIComponent(city)}&refresh=1`
          : `/api/weather?city=${encodeURIComponent(city)}`;
        const response = await fetch(query, { cache: "no-store" });
        const json = await response.json();

        if (!response.ok || !json.success) {
          setWeatherError("We couldn't refresh the forecast right now.");
          setWeatherData(null);
          return;
        }

        setWeatherData(json.data as WeatherApiPayload);
      } catch {
        setWeatherError("We couldn't refresh the forecast right now.");
        setWeatherData(null);
      } finally {
        setWeatherLoading(false);
      }
    },
    []
  );

  const loadShowings = useCallback(async () => {
    setShowingsLoading(true);
    setShowingsError(null);
    try {
      const response = await fetch("/api/showings", { cache: "no-store" });
      const json = await response.json();

      if (!response.ok || !json.success) {
        setShowingsError("We couldn't load upcoming showings right now.");
        return;
      }

      setShowings((json.data?.showings ?? []) as ShowingWithForecast[]);
    } catch {
      setShowingsError("We couldn't load upcoming showings right now.");
    } finally {
      setShowingsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWeather(selectedCity);
  }, [selectedCity, loadWeather]);

  useEffect(() => {
    void loadShowings();
  }, [loadShowings]);

  function handleSelectSlotForShowing(date: string, timeSlot: ShowingTimeSlot) {
    setPrefilledDate(date);
    setPrefilledSlot(timeSlot);
    const el = document.getElementById("save-showing-section");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const cityInfo = getCityConfig(selectedCity);

  return (
    <div className="min-h-screen bg-[#faf9f6] text-stone-900 overflow-x-hidden">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-block h-6 w-1.5 rounded-full bg-amber-600"
              aria-hidden="true"
            />
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-stone-900 sm:text-xl">
                Showing Day Planner
              </h1>
              <p className="text-xs text-stone-500">
                {cityInfo.name}, {cityInfo.region} • Open-Meteo Forecast
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
            <span className="rounded-md border border-stone-200 bg-stone-50 px-2.5 py-1 font-medium">
              Toronto: {torontoFormattedDate}
            </span>
            {weatherData && (
              <span
                className={`rounded-md border px-2.5 py-1 font-medium ${
                  weatherData.cache.isStale
                    ? "border-amber-300 bg-amber-50 text-amber-900"
                    : "border-stone-200 bg-white text-stone-600"
                }`}
              >
                {weatherData.cache.isStale
                  ? "Stale Cache"
                  : weatherData.cache.isCached
                  ? "Cached Forecast"
                  : "Live Forecast"}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 sm:py-6">
        <CitySelector
          selectedCity={selectedCity}
          onSelectCity={setSelectedCity}
          disabled={weatherLoading}
        />

        {weatherData?.cache.isStale && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
          >
            <span>
              Showing the latest available forecast. Weather data may be outdated.
            </span>
            <button
              type="button"
              onClick={() => void loadWeather(selectedCity, true)}
              className="min-h-[36px] rounded-md border border-amber-400 bg-white px-3 py-1 font-semibold text-amber-900 hover:bg-amber-100"
            >
              Retry Refresh
            </button>
          </div>
        )}

        {weatherLoading ? (
          <div
            role="status"
            className="rounded-xl border border-stone-200 bg-white p-8 text-center shadow-xs"
          >
            <p className="text-sm font-medium text-stone-700">
              Checking the latest weather for your city...
            </p>
          </div>
        ) : weatherError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-white p-6 text-center shadow-xs"
          >
            <p className="text-sm font-semibold text-stone-900">
              {weatherError}
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Unable to load forecast data for {selectedCity}.
            </p>
            <button
              type="button"
              onClick={() => void loadWeather(selectedCity, true)}
              className="mt-4 min-h-[44px] rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800"
            >
              Retry
            </button>
          </div>
        ) : weatherData ? (
          <>
            <WeeklyForecast daily={weatherData.daily} />
            <RecommendationsList
              recommendations={weatherData.recommendations}
              onSelectSlotForShowing={handleSelectSlotForShowing}
            />
          </>
        ) : null}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SaveShowingForm
              selectedCity={selectedCity}
              todayToronto={todayToronto}
              prefilledDate={prefilledDate}
              prefilledSlot={prefilledSlot}
              onShowingSaved={loadShowings}
            />
          </div>
          <div className="lg:col-span-7">
            <SavedShowingsList
              showings={showings}
              isLoading={showingsLoading}
              error={showingsError}
              onRetry={() => void loadShowings()}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
