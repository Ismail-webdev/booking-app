import { randomBytes } from "node:crypto";
import { transaction, type Db } from "./db.ts";
import { openingHours } from "./slots.ts";
import { addDays } from "./time.ts";

const SERVICES = [
  ["Puncture repair", "New tube or patch, tyre check, wheel refitted.", 30, 1800],
  ["Brake service", "Pads, cables or bleed, adjusted and tested on the road.", 60, 4500],
  ["Wheel truing", "Spokes tensioned and the rim straightened, per pair.", 60, 4000],
  ["Standard tune-up", "Gears, brakes, bearings and bolts checked and set.", 90, 7500],
  ["Full overhaul", "Stripped, cleaned, regreased and rebuilt.", 180, 19000],
] as const;

const PEOPLE = ["Ana Ruiz", "Tom Becker", "Priya Nair", "Joel Okafor", "Mia Larsen", "Sam Whitlock", "Hana Sato", "Luca Ferri", "Nora Quinn", "Omar Haddad"];
const NOTES = ["", "Gears skip under load.", "", "Rear wheel rubs on the brake.", "", "Needed before the weekend, please.", ""];

export function seedServices(db: Db) {
  if (db.prepare("SELECT 1 FROM services LIMIT 1").get()) return;
  const add = db.prepare("INSERT INTO services (name, description, duration, price_cents) VALUES (?,?,?,?)");
  for (const s of SERVICES) add.run(...s);
}

/** Invented bookings either side of today, so the demo never looks empty. */
export function seedDemoBookings(db: Db, today: string) {
  if (db.prepare("SELECT 1 FROM bookings LIMIT 1").get()) return;
  const services = db.prepare("SELECT id, duration, price_cents FROM services ORDER BY id").all() as
    { id: number; duration: number; price_cents: number }[];
  const add = db.prepare(`INSERT INTO bookings
    (ref, service_id, date, start, end, price_cents, name, email, phone, notes, status)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  let n = 7;
  const next = (max: number) => (n = (n * 1103515245 + 12345) % 2147483648) % max;
  transaction(db, () => {
    for (let offset = -21; offset <= 10; offset++) {
      const date = addDays(today, offset);
      const hours = openingHours(date);
      if (!hours) continue;
      let start = hours.start + 30 * next(3);
      while (start < hours.end) {
        const s = services[next(97) % services.length];
        if (start + s.duration > hours.end) break;
        const name = PEOPLE[next(89) % PEOPLE.length];
        const roll = next(100);
        const status = offset < 0 ? (roll < 86 ? "completed" : roll < 93 ? "no_show" : "cancelled") : "booked";
        add.run(randomBytes(9).toString("base64url"), s.id, date, start, start + s.duration, s.price_cents,
          name, `${name.split(" ")[0].toLowerCase()}@example.com`, "555 0100", NOTES[next(83) % NOTES.length], status);
        start += s.duration + 30 * (next(79) % (offset > 3 ? 6 : 3));
      }
    }
  });
}
