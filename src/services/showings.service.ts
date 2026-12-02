import "server-only";
import type { CityName } from "@/lib/cities";
import { getTimeSlotWindow } from "@/lib/slots";
import { getTorontoTodayDateString } from "@/lib/timezone";
import {
  evaluateShowingRisk,
  type ShowingWithForecast,
} from "@/lib/showings/risk";
import { createShowingValidationSchema } from "@/lib/showings/validation";
import {
  createShowingsRepository,
  type ShowingRecord,
  type ShowingsRepository,
} from "@/repositories/showings.repository";
import {
  getDefaultWeatherService,
  type WeatherServiceResult,
} from "@/services/weather.service";

export class ShowingValidationError extends Error {
  readonly code = "VALIDATION_ERROR" as const;
  readonly fieldErrors: Record<string, string[]>;

  constructor(message: string, fieldErrors: Record<string, string[]> = {}) {
    super(message);
    this.name = "ShowingValidationError";
    this.fieldErrors = fieldErrors;
  }
}

export interface ShowingsServiceDeps {
  repository: ShowingsRepository;
  getCityWeather: (city: CityName) => Promise<WeatherServiceResult>;
  now?: () => Date;
}

export function createShowingsService(deps: ShowingsServiceDeps) {
  const getNow = deps.now ?? (() => new Date());

  return {
    async createShowing(rawInput: unknown): Promise<ShowingRecord> {
      const schema = createShowingValidationSchema(getNow);
      const parsed = schema.safeParse(rawInput);

      if (!parsed.success) {
        const flat = parsed.error.flatten().fieldErrors;
        const fieldErrors: Record<string, string[]> = {};
        for (const [key, messages] of Object.entries(flat)) {
          if (messages && messages.length > 0) {
            fieldErrors[key] = messages;
          }
        }
        throw new ShowingValidationError(
          "Please check the showing details.",
          fieldErrors
        );
      }

      return deps.repository.create(parsed.data);
    },

    async listUpcomingShowings(): Promise<ShowingWithForecast[]> {
      const todayToronto = getTorontoTodayDateString(getNow());
      const showings = await deps.repository.listUpcoming(todayToronto);

      const sorted = [...showings].sort((a, b) => {
        const dateCmp = a.showingDate.localeCompare(b.showingDate);
        if (dateCmp !== 0) return dateCmp;
        return (
          getTimeSlotWindow(a.timeSlot).order -
          getTimeSlotWindow(b.timeSlot).order
        );
      });

      const uniqueCities = Array.from(new Set(sorted.map((s) => s.city)));
      const weatherByCity = new Map<CityName, WeatherServiceResult | null>();

      await Promise.all(
        uniqueCities.map(async (city) => {
          try {
            const result = await deps.getCityWeather(city);
            weatherByCity.set(city, result);
          } catch {
            weatherByCity.set(city, null);
          }
        })
      );

      return sorted.map((showing) =>
        evaluateShowingRisk(showing, weatherByCity.get(showing.city) ?? null)
      );
    },
  };
}

let defaultShowingsService: ReturnType<typeof createShowingsService> | null =
  null;

export function getDefaultShowingsService() {
  if (!defaultShowingsService) {
    const weatherService = getDefaultWeatherService();
    defaultShowingsService = createShowingsService({
      repository: createShowingsRepository(),
      getCityWeather: (city) => weatherService.getCityWeather(city),
    });
  }
  return defaultShowingsService;
}
