"use client";

import { CITY_CONFIGS, type CityName } from "@/lib/cities";

interface CitySelectorProps {
  selectedCity: CityName;
  onSelectCity: (city: CityName) => void;
  disabled?: boolean;
}

export function CitySelector({
  selectedCity,
  onSelectCity,
  disabled = false,
}: CitySelectorProps) {
  return (
    <section aria-labelledby="city-selector-heading">
      <div className="flex items-baseline justify-between mb-2.5">
        <h2
          id="city-selector-heading"
          className="text-xs font-semibold uppercase tracking-wider text-stone-500"
        >
          GTA Market
        </h2>
        <span className="text-xs text-stone-500">Select a city</span>
      </div>
      <div
        role="radiogroup"
        aria-label="Greater Toronto Area Cities"
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
      >
        {CITY_CONFIGS.map((city) => {
          const isSelected = city.name === selectedCity;
          return (
            <button
              key={city.name}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onSelectCity(city.name)}
              className={`min-h-[44px] rounded-lg border px-3 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 ${
                isSelected
                  ? "border-amber-600 bg-amber-50/70 text-stone-900 shadow-xs"
                  : "border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50"
              } disabled:opacity-60`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-sm font-semibold">{city.name}</span>
                {isSelected && (
                  <span
                    className="h-2 w-2 rounded-full bg-amber-600 shrink-0"
                    aria-hidden="true"
                  />
                )}
              </div>
              <span className="block text-[11px] text-stone-500">
                {city.region}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
