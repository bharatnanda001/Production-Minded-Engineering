import { z } from "zod";
import { SUPPORTED_CITIES } from "@/lib/cities";
import { SHOWING_TIME_SLOTS } from "@/lib/slots";
import { isPastTorontoDate } from "@/lib/timezone";

function isValidIsoCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
  );
}

export function createShowingValidationSchema(now: () => Date = () => new Date()) {
  return z.object({
    propertyAddress: z
      .string()
      .trim()
      .min(3, "Property address must be at least 3 characters.")
      .max(200, "Property address must be 200 characters or fewer."),
    city: z.enum(SUPPORTED_CITIES, {
      errorMap: () => ({ message: "Please select a supported GTA city." }),
    }),
    showingDate: z
      .string()
      .trim()
      .refine(isValidIsoCalendarDate, {
        message: "Please provide a valid date (YYYY-MM-DD).",
      })
      .refine((val) => !isPastTorontoDate(val, now()), {
        message: "Showing date cannot be in the past.",
      }),
    timeSlot: z.enum(SHOWING_TIME_SLOTS, {
      errorMap: () => ({ message: "Please select a valid daytime time slot." }),
    }),
    agentName: z
      .string()
      .trim()
      .min(2, "Agent name must be at least 2 characters.")
      .max(100, "Agent name must be 100 characters or fewer."),
  });
}

export type ValidatedShowingInput = z.infer<
  ReturnType<typeof createShowingValidationSchema>
>;
