import { weekday } from "./time.ts";

export const SLOT_STEP = 30;
export const MAX_DAYS_AHEAD = 60;

type Range = { start: number; end: number };

const WEEK: (Range | null)[] = [
  null, // Sunday: closed
  { start: 540, end: 1080 }, { start: 540, end: 1080 }, { start: 540, end: 1080 },
  { start: 540, end: 1080 }, { start: 540, end: 1080 },
  { start: 600, end: 960 }, // Saturday
];

export const openingHours = (date: string) => WEEK[weekday(date)];

export const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end;

export function freeSlots(
  date: string, duration: number, taken: Range[], now: { date: string; minute: number },
): number[] {
  const hours = openingHours(date);
  if (!hours || date < now.date) return [];
  const slots: number[] = [];
  for (let start = hours.start; start + duration <= hours.end; start += SLOT_STEP) {
    if (date === now.date && start <= now.minute) continue;
    if (!taken.some((t) => overlaps({ start, end: start + duration }, t))) slots.push(start);
  }
  return slots;
}
