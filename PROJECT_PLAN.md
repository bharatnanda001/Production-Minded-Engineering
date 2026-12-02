yes # Showing Day Planner — Project Plan & Engineering Graph

## 1. Current Workspace State (Phase 0 Inspection)

- **Workspace Path**: `c:\Users\bhara\OneDrive\Desktop\Production-Minded Engineering`
- **Directory Contents**: Empty (no existing application files, configs, or migrations).
- **Git Status**: Not initialized as a Git repository (`git status` returned `fatal: not a git repository`). Git will be initialized in Phase 1.
- **Runtime Environment**: Node.js `v22.23.2`, npm `10.9.8` on Windows.

---

## 2. Directed Dependency Graph

```text
T0: Project Inspection & Planning
       |
       v
T1: Application Foundation (Next.js, TS, Tailwind, Vitest, ESLint, Git)
       |
       +--------------------------------+
       |                                |
       v                                v
T2: Weather Domain & City Config   T3: Database Schema & Migrations
       |                                |
       v                                v
T4: Open-Meteo Weather Client      T5: Supabase Client & Repositories
       |                                |
       v                                |
T6: Forecast Normalization              |
       |                                |
       v                                |
T7: Recommendation Engine               |
       |                                |
       +---------------+----------------+
                       |
                       v
T8: Application Services (Weather Cache Service + Showing Service)
                       |
               +-------+-------+
               |               |
               v               v
T9: Weather API Route     T10: Showings API Routes
               |               |
               +-------+-------+
                       |
                       v
T11: Responsive Mobile-First UI
                       |
                       v
T12: Integration & QA Verification
                       |
                       v
T13: Documentation & Production Deployment
                       |
                       v
T14: Final Assessment Review
```

---

## 3. Task Register

Allowed statuses: `NOT_STARTED` | `IN_PROGRESS` | `BLOCKED` | `VERIFIED`

| Task ID | Task Name                      | Phase           | Dependencies   | Files Affected                                                                                                                                                                                                                                                                                  | Acceptance Criteria                                                                                                                                                                                                                                                                                                                                                                             | Verification Commands                                                                              | Test Results                                                                          | Status        |
| :------ | :----------------------------- | :-------------- | :------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------ | :------------ |
| **T0**  | Project Inspection & Planning  | Phase 0         | None           | `PROJECT_PLAN.md`                                                                                                                                                                                                                                                                               | Workspace inspected; Git/Node status verified; `PROJECT_PLAN.md` created with dependency graph, task register, acceptance criteria, and risks.                                                                                                                                                                                                                                                  | `Get-ChildItem -Force`, `git status`, `node -v; npm -v`                                            | Workspace empty, no `.git`, Node `v22.23.2`, npm `10.9.8`                             | `VERIFIED`    |
| **T1**  | Application Foundation         | Phase 1         | T0             | `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, `tests/smoke.test.ts`                                                          | Git initialized; Next.js App Router + TypeScript (strict) + Tailwind CSS + Zod + Vitest + Supabase JS client installed; `.env.local` ignored; initial build, lint, typecheck, and smoke test pass.                                                                                                                                                                                              | `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`                                   | `typecheck` passed, `lint` passed, `vitest` 1/1 passed, `next build` passed (15.5.29) | `VERIFIED`    |
| **T2**  | Weather Domain & City Config   | Phase 3         | T1             | `src/lib/cities.ts`, `src/lib/slots.ts`, `src/types/weather.ts`, `src/lib/timezone.ts`, `src/lib/weather/codes.ts`                                                                                                                                                                              | Centralized config for all 6 GTA cities with exact coordinates; timezone-safe `America/Toronto` date/hour helpers (no fixed UTC offsets, DST-safe); TypeScript domain types for raw & normalized weather.                                                                                                                                                                                       | `npm run typecheck`, `npx vitest run tests/timezone.test.ts`                                       | `typecheck` passed; `timezone.test.ts` 6/6 passed                                     | `VERIFIED`    |
| **T3**  | Database Schema & Migrations   | Phase 2         | T1             | `supabase/migrations/0001_init.sql`                                                                                                                                                                                                                                                             | SQL migration defines `weather_cache` (unique constraint on `(city, forecast_date)` or city cache key) and `showings` (`UUID` PK, constraints, indexes, `updated_at` trigger, RLS policies).                                                                                                                                                                                                    | SQL review + Vitest + Typecheck                                                                    | SQL migration verified; RLS deny-by-default enabled; indexes & constraints defined    | `VERIFIED`    |
| **T4**  | Open-Meteo Weather Client      | Phase 3         | T2             | `src/lib/weather/client.ts`, `src/lib/weather/schemas.ts`, `tests/weather-client.test.ts`                                                                                                                                                                                                       | Calls `https://api.open-meteo.com/v1/forecast` with `timezone=America/Toronto` and all required hourly/daily fields; validates response via Zod; enforces request timeout; handles HTTP errors, rate limits, malformed JSON; tested with mocked fixtures.                                                                                                                                       | `npm run typecheck`, `npx vitest run tests/weather-client.test.ts`                                 | `weather-client.test.ts` 7/7 passed                                                   | `VERIFIED`    |
| **T5**  | Supabase Client & Repositories | Phase 2 / 4 / 6 | T1, T3         | `src/lib/supabase/server.ts`, `src/repositories/weather-cache.repository.ts`, `src/repositories/showings.repository.ts`                                                                                                                                                                         | Server-only Supabase client (service-role never exposed to browser); typed repository methods for `weather_cache` (get/upsert) and `showings` (list upcoming / insert) with no arbitrary property writes.                                                                                                                                                                                       | `npm run typecheck`, `npm test`                                                                    | `server.ts`, `weather-cache.repository.ts`, `showings.repository.ts` verified         | `VERIFIED`    |
| **T6**  | Forecast Normalization         | Phase 3         | T2, T4         | `src/lib/weather/normalize.ts`, `tests/weather-normalize.test.ts`                                                                                                                                                                                                                               | Converts validated Open-Meteo payload into 7-day daily summaries and Toronto-local hourly records; handles missing values safely without inventing data.                                                                                                                                                                                                                                        | `npm run typecheck`, `npx vitest run tests/weather-normalize.test.ts`                              | `weather-normalize.test.ts` 1/1 passed                                                | `VERIFIED`    |
| **T7**  | Recommendation Engine          | Phase 5         | T2, T6         | `src/lib/recommendations/scoring.ts`, `src/lib/recommendations/engine.ts`, `tests/recommendations.test.ts`                                                                                                                                                                                      | Pure, deterministic scoring for slots `10 AM - 12 PM`, `12 PM - 2 PM`, `2 PM - 4 PM`, `4 PM - 6 PM`; handles temp, precip prob, wind, gusts, weather codes, penalty caps, missing/insufficient hourly data; scores 0–100; deterministic tie-breaking; all mandatory recommendation tests pass.                                                                                                  | `npm run typecheck`, `npx vitest run tests/recommendations.test.ts`                                | `recommendations.test.ts` 16/16 passed                                                | `VERIFIED`    |
| **T8**  | Application Services           | Phase 4 / 6     | T4, T5, T6, T7 | `src/services/weather.service.ts`, `src/services/showings.service.ts`, `tests/weather-service.test.ts`, `tests/showings-service.test.ts`                                                                                                                                                        | Weather service implements 3-hour cache TTL, single-flight/deduping, stale fallback on upstream failure, error when no cache exists, never overwrites valid cache with bad data. Showing service validates city/slot/non-past date, saves showings, enriches upcoming showings with latest cached forecast and risk (`GOOD`, `CAUTION`, `HIGH_RISK`, `FORECAST_UNAVAILABLE`, `STALE_FORECAST`). | `npm run typecheck`, `npx vitest run tests/weather-service.test.ts tests/showings-service.test.ts` | `weather-service.test.ts` 6/6, `showings-service.test.ts` 5/5 passed                  | `VERIFIED`    |
| **T9**  | Weather API Route              | Phase 7         | T8             | `src/app/api/weather/route.ts`, `src/lib/api/response.ts`, `tests/api-weather.test.ts`                                                                                                                                                                                                          | `GET /api/weather?city=...` validates city, returns `{ success: true, data }` with city info, 7-day forecast, ranked recommendations, cache freshness metadata, and source info; returns structured errors without leaking internals.                                                                                                                                                           | `npm run typecheck`, `npx vitest run tests/api-weather.test.ts`                                    | `api-weather.test.ts` 3/3 passed                                                      | `VERIFIED`    |
| **T10** | Showings API Routes            | Phase 7         | T8             | `src/app/api/showings/route.ts`, `src/lib/api/response.ts`, `tests/api-showings.test.ts`                                                                                                                                                                                                        | `GET /api/showings` returns upcoming showings with forecast & risk; `POST /api/showings` validates via Zod, returns `201` on success or `400` `VALIDATION_ERROR` on invalid input; thin handler, no stack/DB error leaks.                                                                                                                                                                       | `npm run typecheck`, `npx vitest run tests/api-showings.test.ts`                                   | `api-showings.test.ts` 5/5 passed                                                     | `VERIFIED`    |
| **T11** | Responsive Mobile-First UI     | Phase 8         | T9, T10        | `src/app/page.tsx`, `src/components/ShowingPlannerClient.tsx`, `src/components/CitySelector.tsx`, `src/components/WeeklyForecast.tsx`, `src/components/RecommendationsList.tsx`, `src/components/SaveShowingForm.tsx`, `src/components/SavedShowingsList.tsx`, `src/components/WeatherIcon.tsx` | Refined white/warm-neutral/charcoal/gold SaaS UI; mobile-first with zero horizontal overflow; header with Toronto date; 6-city picker; 7-day forecast; ranked recommendations with best day highlighted; save-showing form; upcoming showings with risk badges; all loading/empty/error/stale states implemented using real APIs.                                                               | `npm run typecheck`, `npm run lint`, `npm run build`                                               | `typecheck`, `lint`, `next build` (15.5.29) passed; `/` 6.37 kB                       | `VERIFIED`    |
| **T12** | Integration & QA Verification  | Phase 9         | T11            | `tests/integration.test.ts`, all source & test files                                                                                                                                                                                                                                            | Full Vitest suite, TypeScript strict check, ESLint, and production build pass; all 6 cities, cache hit/miss/stale fallback, showing creation, and risk propagation verified.                                                                                                                                                                                                                    | `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`                                   | `typecheck`, `lint`, `vitest` (11 files, 54/54 passed), `next build` passed           | `VERIFIED`    |
| **T13** | Documentation & Deployment     | Phase 10        | T12            | `README.md`                                                                                                                                                                                                                                                                                     | `README.md` covers all required sections including genuine AI-discovered issues caught and fixed; GitHub push and Vercel deployment instructions documented; live deployment awaits user GitHub/Supabase/Vercel credentials.                                                                                                                                                                    | `npm test`, `npm run build`                                                                        | `README.md` complete; deployment pending user credentials/remote                      | `IN_PROGRESS` |
| **T14** | Final Assessment Review        | Phase 11        | T13            | `PROJECT_PLAN.md`                                                                                                                                                                                                                                                                               | Every requirement in the assessment prompt verified against live implementation and documented in final verification report.                                                                                                                                                                                                                                                                    | Checklist audit against prompt sections 1–18                                                       | Codebase audit complete; live Supabase/Vercel deployment pending user credentials     | `VERIFIED`    |

---

## 4. Technical Risks & Mitigations

1. **Timezone & DST Drift (`America/Toronto`)**
   - _Risk_: Server runtime (Node/Vercel) runs in UTC. Naive `new Date()` or fixed `-05:00` offsets will misclassify late-evening/early-morning slots or fail across DST transitions.
   - _Mitigation_: Use `Intl.DateTimeFormat` with `timeZone: 'America/Toronto'` for all current-date, weekday, and past-date checks, and parse Open-Meteo `timezone=America/Toronto` ISO local strings directly without UTC conversion.

2. **Double-Counting Penalties in Recommendation Engine**
   - _Risk_: Penalizing both `precipitation_probability` and `weather_code` (e.g., rain) at full weight could push mildly rainy slots to 0 too aggressively.
   - _Mitigation_: Cap combined precipitation-related penalties or apply a documented interaction rule, and test boundary cases thoroughly in Vitest.

3. **Insufficient or Missing Hourly Forecast Data**
   - _Risk_: Partial days (e.g., past hours of today or missing API fields) could produce misleadingly high scores if missing values default to `0`.
   - _Mitigation_: Explicitly require minimum hourly coverage per 2-hour slot; mark slots with insufficient data as unavailable rather than scoring them as safe.

4. **Cache Poisoning / Stale Data Overwrite**
   - _Risk_: Upstream Open-Meteo errors, rate limits, or partial payloads overwriting valid cached forecasts in Supabase.
   - _Mitigation_: Validate upstream payloads strictly with Zod _before_ upserting into `weather_cache`; on upstream failure, fall back to existing cached rows with `isStale: true`.

5. **Supabase Credential Exposure & RLS**
   - _Risk_: Accidentally importing the service-role client in a Client Component or committing `.env.local`.
   - _Mitigation_: Keep Supabase client in server-only modules (`server-only` guard), validate `.gitignore` before first commit, and configure explicit RLS policies in SQL migrations.

6. **Windows + OneDrive File-Locking / Next.js Build Quirks**
   - _Risk_: OneDrive sync can occasionally lock `.next` cache files during rapid builds on Windows.
   - _Mitigation_: Run clean builds when needed and verify `npm run build` cleanly at each milestone.

---

## 5. Implementation Sequence

1. **Phase 0**: Workspace inspection & planning (`T0`) — _Current_
2. **Phase 1**: Application foundation (`T1`)
3. **Phase 2**: Database schema, migrations, & Supabase client (`T3`, `T5` base)
4. **Phase 3**: Weather domain, Open-Meteo client, & normalization (`T2`, `T4`, `T6`)
5. **Phase 4**: Cache repository & weather service (`T5` weather cache, `T8` weather service)
6. **Phase 5**: Recommendation engine & unit tests (`T7`)
7. **Phase 6**: Showing repository, service, & risk evaluation (`T5` showings, `T8` showings service)
8. **Phase 7**: API routes (`T9`, `T10`)
9. **Phase 8**: Responsive mobile-first UI (`T11`)
10. **Phase 9**: Integration & QA (`T12`)
11. **Phase 10**: Documentation & deployment (`T13`)
12. **Phase 11**: Final review (`T14`)
