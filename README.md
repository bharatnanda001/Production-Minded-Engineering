# Showing Day Planner

A mobile-first real estate operations web application that helps Greater Toronto Area (GTA) real estate agents plan property showings and open houses using 7-day Open-Meteo forecasts, deterministic daytime slot recommendations, and Supabase-backed weather caching and showing tracking.

---

## Tech Stack

- **Framework**: Next.js 15 (App Router) + React 19
- **Language**: TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`)
- **Styling**: Tailwind CSS v4
- **Validation**: Zod
- **Database**: Supabase PostgreSQL (`@supabase/supabase-js`, server-side only)
- **Weather Provider**: Open-Meteo Forecast API
- **Testing**: Vitest
- **Deployment**: Vercel

---

## Architecture & Data Flow

The codebase is organized into strict, testable layers:

```text
UI (Client Components)
  └── GET /api/weather?city=... , GET/POST /api/showings (Thin Route Handlers)
        ├── WeatherService (3h Cache TTL, Single-Flight Dedupe, Stale Fallback)
        │     ├── WeatherCacheRepository -> Supabase (weather_cache)
        │     ├── OpenMeteoClient (Zod validation, timeout, 429/5xx handling)
        │     └── ForecastNormalizer (Toronto local time, null-safe)
        ├── RecommendationEngine (Pure, deterministic 0-100 slot scoring)
        └── ShowingsService (Zod validation, dynamic risk evaluation)
              └── ShowingsRepository -> Supabase (showings)
```

### Key Architectural Boundaries
- **No direct browser-to-Open-Meteo calls**: All weather fetches pass through the server-side `WeatherService` and `/api/weather`.
- **No browser-exposed Supabase service-role credentials**: `src/lib/supabase/server.ts` enforces `import "server-only"`. Both database tables have Row Level Security (RLS) enabled with deny-by-default for `anon`/`authenticated` roles.
- **Timezone safety**: All date, weekday, and past-date checks use `Intl.DateTimeFormat` with `timeZone: "America/Toronto"` rather than fixed UTC offsets.

---

## City Configuration

Centralized in `src/lib/cities.ts` (never duplicated across components):

| City | Latitude | Longitude | Region |
| :--- | :--- | :--- | :--- |
| Brampton | `43.7315` | `-79.7624` | Peel Region |
| Mississauga | `43.5890` | `-79.6441` | Peel Region |
| Toronto | `43.6532` | `-79.3832` | Metro Toronto |
| Vaughan | `43.8561` | `-79.5085` | York Region |
| Oakville | `43.4675` | `-79.6877` | Halton Region |
| Milton | `43.5183` | `-79.8774` | Halton Region |

---

## Weather API Integration

- **Endpoint**: `https://api.open-meteo.com/v1/forecast`
- **Parameters**: `timezone=America/Toronto`, `forecast_days=7`
- **Hourly fields**: `temperature_2m`, `apparent_temperature`, `precipitation_probability`, `precipitation`, `rain`, `showers`, `weather_code`, `wind_speed_10m`, `wind_gusts_10m`, `cloud_cover`
- **Daily fields**: `weather_code`, `temperature_2m_max`, `temperature_2m_min`, `precipitation_probability_max`, `precipitation_sum`, `wind_speed_10m_max`, `wind_gusts_10m_max`
- **Resilience**: 8-second `AbortController` timeout, explicit handling for HTTP `429` rate limits, `5xx` errors, malformed JSON, and Zod schema validation failures.

---

## Recommendation Scoring Methodology

Implemented as pure functions in `src/lib/recommendations/scoring.ts` and `src/lib/recommendations/engine.ts`.

- **Evaluated Daytime Slots**: `10 AM - 12 PM`, `12 PM - 2 PM`, `2 PM - 4 PM`, `4 PM - 6 PM` (Toronto local time).
- **Data Completeness Guard**: Each 2-hour slot requires both hourly points and core metrics (temperature, precipitation probability, wind speed). Slots with insufficient data are marked `Unavailable` rather than scored as safe.
- **Starting Score**: `100`
- **Penalties**:
  - **Precipitation Probability**: `0–10%` (`0`), `11–30%` (`-5`), `31–50%` (`-15`), `51–70%` (`-25`), `>70%` (`-35`)
  - **Apparent Temperature**: `10–25°C` (`0`), `5–9°C` or `26–30°C` (`-8`), `0–4°C` or `>30°C` (`-18`), `<0°C` (`-25`)
  - **Wind & Gusts**: Speed `0–20` (`0`), `21–30` (`-5`), `31–40` (`-12`), `>40 km/h` (`-20`), plus gust penalties (`46–60 km/h`: `-6`, `>60 km/h`: `-12`), capped at `28` total wind penalty
  - **Weather Condition**: Thunderstorm (`-25`), Heavy rain (`-25`), Snow (`-20`), Moderate rain (`-15`), Light rain (`-8`), Drizzle (`-6`), Fog (`-5`)
  - **Double-Counting Prevention**: Combined `precipitation_probability + weather_condition` penalty is capped at `45` so a single rain event does not zero out mild-temperature/low-wind slots.
  - **Fallback Uncertainty**: `-3` if `apparent_temperature` is missing and air temperature is used as fallback.
- **Clamping & Classification**: Clamped `0–100`: `85–100` **Excellent**, `70–84` **Good**, `50–69` **Fair**, `0–49` **Poor**.
- **Deterministic Tie-Breaking**:
  1. Available before unavailable
  2. Higher score
  3. Lower precipitation probability
  4. Lower wind speed
  5. Earlier date
  6. Earlier daytime slot

---

## Cache Strategy & Stale Data Handling

- **Table**: `public.weather_cache` with unique constraint on `(city, forecast_date)` (`forecast_date` anchored to `America/Toronto` today).
- **Fresh TTL**: `3 hours` (`CACHE_TTL_MS = 3 * 60 * 60 * 1000`).
- **Single-Flight Deduplication**: Concurrent requests for the same city share one in-flight upstream request.
- **Stale Fallback**: If the cache is expired and Open-Meteo fails, the latest cached forecast is returned with `isStale: true`, `source: "stale-cache"`, and a visible banner: *"Showing the latest available forecast. Weather data may be outdated."* Valid cached rows are never overwritten with invalid or partial payloads.
- **Database Outage Resilience**: If Supabase is unreachable, `WeatherService` degrades gracefully to live Open-Meteo responses without crashing.

---

## Saved Showing Functionality & Database Schema

- **Table**: `public.showings` (`id`, `property_address`, `city`, `showing_date`, `time_slot`, `agent_name`, `created_at`, `updated_at`) defined in `supabase/migrations/0001_init.sql`.
- **Dynamic Risk Evaluation**: Weather risk is **never** permanently stored on the showing row. On `GET /api/showings`, each upcoming showing is matched against the latest cached forecast for its city and assigned:
  - `GOOD` (score >= 70)
  - `CAUTION` (score 50–69)
  - `HIGH_RISK` (score < 50)
  - `STALE_FORECAST` (matched against stale cache)
  - `FORECAST_UNAVAILABLE` (beyond 7-day horizon or missing slot data — displays *"Forecast not available yet"*)

---

## Local Setup & Commands

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and set your Supabase credentials:
   ```env
   SUPABASE_URL=https://your-project-ref.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
   ```
3. **Run SQL migration**:
   Execute `supabase/migrations/0001_init.sql` in the Supabase SQL Editor (or via `supabase db push` if using the Supabase CLI).
4. **Run development server**:
   ```bash
   npm run dev
   ```
5. **Verification commands**:
   ```bash
   npm run typecheck   # TypeScript strict check
   npm run lint        # ESLint
   npm test            # Vitest suite (54 tests across 11 files)
   npm run build       # Next.js production build
   ```

---

## Deployment Instructions (GitHub + Vercel)

1. Push the repository to GitHub (ensure `.env.local` is not tracked).
2. Import the GitHub repository into Vercel.
3. Add environment variables in Vercel Project Settings:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Ensure `supabase/migrations/0001_init.sql` has been applied to your production Supabase project.
5. Deploy and verify `GET /`, `GET /api/weather?city=Toronto`, `GET /api/showings`, and `POST /api/showings`.

---

## Assumptions, Limitations & Future Improvements

- **Assumptions**: Daytime showings occur between 10 AM and 6 PM; apparent temperature and precipitation probability are primary comfort drivers for buyers and agents walking properties.
- **Limitations**: In-memory single-flight deduplication is per serverless instance; forecasts beyond 7 days cannot be scored until Open-Meteo's horizon reaches them; no user authentication is implemented per assessment scope.
- **What Could Be Improved**: Add showing edit/delete/reschedule actions, multi-agent filtering, automated weather-alert notifications when a saved showing degrades to `HIGH_RISK`, and distributed Redis/Upstash locking for cache refresh across serverless instances.

---

## AI Tools & Genuine Issue Caught During Development

- **AI Tools Used**: Antigravity coding assistant for phased scaffolding, TypeScript/Vitest generation, and code review.
- **Genuine Issues Caught and Corrected**:
  1. **Vitest + `server-only` conflict (Phase 2)**: Importing `src/lib/supabase/server.ts` in Vitest's Node runner threw `Error: This module cannot be imported from a Client Component module` because the `server-only` package rejects non-`react-server` runtimes. Caught during `npm test` and fixed by aliasing `server-only` to a no-op stub in `vitest.config.ts` while preserving Next.js's build-time protection.
  2. **Scoring calibration in `CAUTION` test fixture (Phase 6)**: An initial test fixture in `tests/showings-service.test.ts` (`weatherCode: 63`, `precipProb: 60`, `apparentTemp: 8`, `windKmh: 22`) was expected to yield `CAUTION` (50–69), but Vitest caught that the deterministic penalties summed to 53 (score `47` -> `HIGH_RISK`). Verified the math against the scoring rules and updated the test fixture to true moderate-caution conditions (`weatherCode: 61`, `precipProb: 55`, `apparentTemp: 8`, `windKmh: 15`, score `59` -> `CAUTION`).
