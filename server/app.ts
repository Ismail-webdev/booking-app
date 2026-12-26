import { randomBytes } from "node:crypto";
import express, { type ErrorRequestHandler } from "express";
import { createAuth, rateLimit } from "./auth.ts";
import { transaction, type Db } from "./db.ts";
import { freeSlots, MAX_DAYS_AHEAD, openingHours } from "./slots.ts";
import { addDays, isDate, shopNow } from "./time.ts";

export type Options = {
  db: Db; password: string; secret: string; timeZone: string;
  demo?: boolean; secure?: boolean; staticDir?: string; now?: () => Date;
};

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Service = { id: number; name: string; description: string; duration: number; price_cents: number; active: number };

const STATUSES = ["booked", "completed", "no_show", "cancelled"];
const BOOKING = `SELECT b.*, s.name AS service FROM bookings b JOIN services s ON s.id = b.service_id`;

function text(value: unknown, label: string, max: number, required = true) {
  const v = typeof value === "string" ? value.trim() : "";
  if (required && !v) throw new HttpError(400, `Enter ${label}.`);
  if (v.length > max) throw new HttpError(400, `Shorten ${label} to ${max} characters or fewer.`);
  return v;
}

function serviceInput(body: any) {
  const { duration, price_cents } = body ?? {};
  if (!Number.isInteger(duration) || duration < 15 || duration > 360)
    throw new HttpError(400, "Set a duration between 15 and 360 minutes.");
  if (!Number.isInteger(price_cents) || price_cents < 0 || price_cents > 10_000_000)
    throw new HttpError(400, "Set a price of 0 or more.");
  return {
    name: text(body.name, "a service name", 60), description: text(body.description, "the description", 160, false),
    duration, price_cents, active: body.active === false ? 0 : 1,
  };
}

export function createApp(o: Options) {
  const { db } = o;
  const app = express();
  const auth = createAuth({ password: o.password, secret: o.secret, secure: o.secure ?? false });
  const now = () => shopNow(o.timeZone, o.now?.());

  app.disable("x-powered-by");
  if (o.secure) app.set("trust proxy", 1);
  app.use(express.json({ limit: "20kb" }));

  const taken = (date: string, exceptId = 0) =>
    db.prepare("SELECT start, end FROM bookings WHERE date = ? AND status != 'cancelled' AND id != ?")
      .all(date, exceptId) as { start: number; end: number }[];

  // --- Customers ---

  app.get("/api/config", (_req, res) => {
    res.json({ today: now().date, demo: Boolean(o.demo), maxDays: MAX_DAYS_AHEAD });
  });

  app.get("/api/services", (_req, res) => {
    res.json(db.prepare("SELECT id, name, description, duration, price_cents FROM services WHERE active = 1 ORDER BY duration, id").all());
  });

  app.get("/api/availability", (req, res) => {
    const service = db.prepare("SELECT * FROM services WHERE id = ? AND active = 1").get(Number(req.query.service) || 0) as Service | undefined;
    if (!service) throw new HttpError(404, "That service is no longer offered.");
    const today = now();
    const from = isDate(req.query.from) ? req.query.from : today.date;
    const last = addDays(today.date, MAX_DAYS_AHEAD);
    res.json(Array.from({ length: 7 }, (_, i) => {
      const date = addDays(from, i);
      return { date, open: Boolean(openingHours(date)), slots: date > last ? [] : freeSlots(date, service.duration, taken(date), today) };
    }));
  });

  app.post("/api/bookings", rateLimit(20, 10 * 60_000), (req, res) => {
    const body = req.body ?? {};
    const name = text(body.name, "your name", 80);
    const email = text(body.email, "your email", 120);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Enter an email address like name@example.com.");
    const phone = text(body.phone, "your phone number", 30, false);
    const notes = text(body.notes, "the notes", 500, false);
    const { date, start } = body;
    const today = now();
    if (!isDate(date) || !Number.isInteger(start) || date > addDays(today.date, MAX_DAYS_AHEAD))
      throw new HttpError(400, "Choose a date and time.");

    const ref = randomBytes(9).toString("base64url");
    transaction(db, () => {
      const service = db.prepare("SELECT * FROM services WHERE id = ? AND active = 1").get(Number(body.serviceId) || 0) as Service | undefined;
      if (!service) throw new HttpError(404, "That service is no longer offered.");
      if (!freeSlots(date, service.duration, taken(date), today).includes(start))
        throw new HttpError(409, "That time has just been taken. Choose another.");
      db.prepare(`INSERT INTO bookings (ref, service_id, date, start, end, price_cents, name, email, phone, notes)
        VALUES (?,?,?,?,?,?,?,?,?,?)`)
        .run(ref, service.id, date, start, start + service.duration, service.price_cents, name, email, phone, notes);
    });
    res.status(201).json({ ref });
  });

  const findByRef = (ref: string) => {
    const b = db.prepare(`${BOOKING} WHERE b.ref = ?`).get(ref) as any;
    if (!b) throw new HttpError(404, "We can't find that booking. Check the link.");
    const t = now();
    const { date, start, end, price_cents, name, status, service } = b;
    const upcoming = date > t.date || (date === t.date && start > t.minute);
    return { ref, date, start, end, price_cents, name, status, service, canCancel: status === "booked" && upcoming };
  };

  app.get("/api/bookings/:ref", (req, res) => void res.json(findByRef(req.params.ref)));

  app.post("/api/bookings/:ref/cancel", (req, res) => {
    const { ref } = req.params;
    if (!findByRef(ref).canCancel) throw new HttpError(409, "This booking can no longer be cancelled online.");
    db.prepare("UPDATE bookings SET status = 'cancelled' WHERE ref = ?").run(ref);
    res.json(findByRef(ref));
  });

  // --- Staff ---

  app.get("/api/session", (req, res) => void res.json({ signedIn: auth.signedIn(req) }));
  app.post("/api/session", rateLimit(10, 10 * 60_000), (req, res) => {
    if (!auth.checkPassword(req.body?.password)) throw new HttpError(401, "Wrong password. Try again.");
    auth.signIn(res);
    res.json({ signedIn: true });
  });
  app.delete("/api/session", (_req, res) => {
    auth.signOut(res);
    res.json({ signedIn: false });
  });

  const admin = express.Router();
  app.use("/api/admin", auth.require, admin);

  admin.get("/bookings", (req, res) => {
    const where: string[] = [];
    const args: (string | number)[] = [];
    const { from, to, status, q } = req.query;
    if (isDate(from)) { where.push("b.date >= ?"); args.push(from); }
    if (isDate(to)) { where.push("b.date <= ?"); args.push(to); }
    if (typeof status === "string" && STATUSES.includes(status)) { where.push("b.status = ?"); args.push(status); }
    if (typeof q === "string" && q.trim()) {
      where.push("(instr(lower(b.name), ?) OR instr(lower(b.email), ?) OR instr(lower(s.name), ?))");
      const needle = q.trim().toLowerCase();
      args.push(needle, needle, needle);
    }
    res.json(db.prepare(`${BOOKING} ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY b.date DESC, b.start DESC LIMIT 300`).all(...args));
  });

  admin.get("/hours", (req, res) => {
    if (!isDate(req.query.date)) throw new HttpError(400, "Choose a date.");
    res.json(openingHours(req.query.date));
  });

  admin.patch("/bookings/:id", (req, res) => {
    const id = Number(req.params.id) || 0;
    const status = req.body?.status;
    if (!STATUSES.includes(status)) throw new HttpError(400, "Unknown status.");
    transaction(db, () => {
      const b = db.prepare("SELECT * FROM bookings WHERE id = ?").get(id) as any;
      if (!b) throw new HttpError(404, "That booking no longer exists.");
      // Reviving a cancelled booking must not land on top of a newer one.
      if (b.status === "cancelled" && status !== "cancelled" && taken(b.date, id).some((t) => b.start < t.end && t.start < b.end))
        throw new HttpError(409, "Another booking now holds that time.");
      db.prepare("UPDATE bookings SET status = ? WHERE id = ?").run(status, id);
    });
    res.json(db.prepare(`${BOOKING} WHERE b.id = ?`).get(id));
  });

  admin.get("/services", (_req, res) => void res.json(db.prepare("SELECT * FROM services ORDER BY active DESC, duration, id").all()));

  admin.post("/services", (req, res) => {
    const s = serviceInput(req.body);
    const { lastInsertRowid } = db.prepare("INSERT INTO services (name, description, duration, price_cents, active) VALUES (?,?,?,?,?)")
      .run(s.name, s.description, s.duration, s.price_cents, s.active);
    res.status(201).json({ id: Number(lastInsertRowid) });
  });

  admin.put("/services/:id", (req, res) => {
    const s = serviceInput(req.body);
    const { changes } = db.prepare("UPDATE services SET name=?, description=?, duration=?, price_cents=?, active=? WHERE id=?")
      .run(s.name, s.description, s.duration, s.price_cents, s.active, Number(req.params.id) || 0);
    if (!changes) throw new HttpError(404, "That service no longer exists.");
    res.json({ ok: true });
  });

  app.use("/api", () => { throw new HttpError(404, "Not found."); });

  if (o.staticDir) {
    app.use(express.static(o.staticDir));
    app.get("/{*path}", (_req, res) => res.sendFile("index.html", { root: o.staticDir }));
  }

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    const status = err instanceof HttpError ? err.status : err?.type?.startsWith("entity.") ? 400 : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: err instanceof HttpError ? err.message : "Something went wrong. Try again." });
  };
  app.use(onError);
  return app;
}
