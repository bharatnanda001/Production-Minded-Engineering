export const TORONTO_TIMEZONE = "America/Toronto" as const;

/**
 * Returns YYYY-MM-DD in America/Toronto local time using Intl.DateTimeFormat,
 * avoiding fixed UTC offsets and respecting Daylight Saving Time.
 */
export function getTorontoTodayDateString(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * Returns a human-readable current date string in America/Toronto (e.g. "Tue, Dec 1, 2026").
 */
export function getTorontoFormattedDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO_TIMEZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(now);
}

/**
 * Returns current local hour (0-23) in America/Toronto.
 */
export function getTorontoCurrentHour(now: Date = new Date()): number {
  const hourStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO_TIMEZONE,
    hour: "2-digit",
    hour12: false,
  }).format(now);
  const parsed = Number.parseInt(hourStr, 10);
  return parsed === 24 ? 0 : parsed;
}

/**
 * Computes weekday name (e.g. "Monday") for a YYYY-MM-DD calendar date
 * without local/UTC timezone drift.
 */
export function getWeekdayFromIsoDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    throw new Error(`Invalid ISO date string: ${isoDate}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));

  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
  }).format(utcNoon);
}

/**
 * Parses an Open-Meteo local timestamp string ("YYYY-MM-DDTHH:MM")
 * already localized to America/Toronto without converting through UTC.
 */
export function parseOpenMeteoLocalTimestamp(
  timestamp: string
): { date: string; hour: number } | null {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(timestamp);
  if (!match || !match[1] || !match[2]) {
    return null;
  }
  const hour = Number.parseInt(match[2], 10);
  if (Number.isNaN(hour) || hour < 0 || hour > 23) {
    return null;
  }
  return { date: match[1], hour };
}

/**
 * Checks if a YYYY-MM-DD date is strictly before today in America/Toronto.
 */
export function isPastTorontoDate(
  isoDate: string,
  now: Date = new Date()
): boolean {
  const today = getTorontoTodayDateString(now);
  return isoDate < today;
}
