import { describe, expect, it } from "vitest";
import {
  getTorontoCurrentHour,
  getTorontoTodayDateString,
  getWeekdayFromIsoDate,
  isPastTorontoDate,
  parseOpenMeteoLocalTimestamp,
} from "@/lib/timezone";

describe("timezone utilities (America/Toronto)", () => {
  it("resolves Toronto local date across UTC midnight boundary in EDT", () => {
    // 2026-07-01T02:30:00Z is 2026-06-30 22:30 EDT (UTC-4)
    const utcNight = new Date("2026-07-01T02:30:00Z");
    expect(getTorontoTodayDateString(utcNight)).toBe("2026-06-30");
    expect(getTorontoCurrentHour(utcNight)).toBe(22);
  });

  it("resolves Toronto local date across UTC midnight boundary in EST", () => {
    // 2026-12-01T04:15:00Z is 2026-11-30 23:15 EST (UTC-5)
    const utcNight = new Date("2026-12-01T04:15:00Z");
    expect(getTorontoTodayDateString(utcNight)).toBe("2026-11-30");
    expect(getTorontoCurrentHour(utcNight)).toBe(23);
  });

  it("handles DST transition dates accurately", () => {
    // Just after spring-forward (2026-03-08 02:00 EST -> 03:00 EDT)
    const springForward = new Date("2026-03-08T08:00:00Z");
    expect(getTorontoTodayDateString(springForward)).toBe("2026-03-08");
    expect(getTorontoCurrentHour(springForward)).toBe(4);
  });

  it("computes weekday from ISO date without off-by-one drift", () => {
    expect(getWeekdayFromIsoDate("2026-12-01")).toBe("Tuesday");
    expect(getWeekdayFromIsoDate("2026-12-06")).toBe("Sunday");
  });

  it("parses Open-Meteo local timestamps", () => {
    expect(parseOpenMeteoLocalTimestamp("2026-12-01T10:00")).toEqual({
      date: "2026-12-01",
      hour: 10,
    });
    expect(parseOpenMeteoLocalTimestamp("invalid")).toBeNull();
    expect(parseOpenMeteoLocalTimestamp("2026-12-01T25:00")).toBeNull();
  });

  it("detects past dates in Toronto timezone", () => {
    const now = new Date("2026-12-01T17:00:00Z"); // 12:00 EST on 2026-12-01
    expect(isPastTorontoDate("2026-11-30", now)).toBe(true);
    expect(isPastTorontoDate("2026-12-01", now)).toBe(false);
    expect(isPastTorontoDate("2026-12-02", now)).toBe(false);
  });
});
