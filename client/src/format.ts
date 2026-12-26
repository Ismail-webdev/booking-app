import type { Status } from "./api";

const utc = (date: string) => new Date(`${date}T00:00:00Z`);
const day = (date: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(utc(date));

export const longDate = (d: string) => day(d, { weekday: "long", day: "numeric", month: "long" });
export const shortDate = (d: string) => day(d, { weekday: "short", day: "numeric", month: "short" });
export const weekdayName = (d: string) => day(d, { weekday: "short" });
export const dayNumber = (d: string) => day(d, { day: "numeric" });

export const time = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export function duration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h} h`, m && `${m} min`].filter(Boolean).join(" ") || "0 min";
}

export const money = (cents: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

export function addDays(date: string, n: number) {
  const d = utc(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The Monday of the week containing `date`. */
export const weekStart = (date: string) => addDays(date, -((utc(date).getUTCDay() + 6) % 7));

export const STATUS_LABEL: Record<Status, string> = {
  booked: "Booked", completed: "Completed", no_show: "No-show", cancelled: "Cancelled",
};
