export const SHOWING_TIME_SLOTS = [
  "10 AM - 12 PM",
  "12 PM - 2 PM",
  "2 PM - 4 PM",
  "4 PM - 6 PM",
] as const;

export type ShowingTimeSlot = (typeof SHOWING_TIME_SLOTS)[number];

export interface TimeSlotWindow {
  readonly label: ShowingTimeSlot;
  readonly startHour: number; // inclusive, 24h Toronto local time
  readonly endHour: number;   // exclusive for hourly buckets (e.g. 10, 11 for 10 AM - 12 PM)
  readonly order: number;
}

export const TIME_SLOT_WINDOWS: readonly TimeSlotWindow[] = [
  { label: "10 AM - 12 PM", startHour: 10, endHour: 12, order: 0 },
  { label: "12 PM - 2 PM", startHour: 12, endHour: 14, order: 1 },
  { label: "2 PM - 4 PM", startHour: 14, endHour: 16, order: 2 },
  { label: "4 PM - 6 PM", startHour: 16, endHour: 18, order: 3 },
] as const;

const SLOT_MAP = new Map<string, TimeSlotWindow>(
  TIME_SLOT_WINDOWS.map((slot) => [slot.label, slot])
);

export function isSupportedTimeSlot(value: string): value is ShowingTimeSlot {
  return SLOT_MAP.has(value);
}

export function getTimeSlotWindow(slot: ShowingTimeSlot): TimeSlotWindow {
  const win = SLOT_MAP.get(slot);
  if (!win) {
    throw new Error(`Unsupported time slot: ${slot}`);
  }
  return win;
}
