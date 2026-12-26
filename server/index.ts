import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { createApp } from "./app.ts";
import { openDb } from "./db.ts";
import { seedDemoBookings, seedServices } from "./seed.ts";
import { shopNow } from "./time.ts";

const env = process.env;
const production = env.NODE_ENV === "production";
const demo = env.DEMO_MODE === "1" || (!production && env.DEMO_MODE !== "0");
const password = env.ADMIN_PASSWORD ?? (demo ? "demo1234" : "");
if (!password) throw new Error("Set ADMIN_PASSWORD, or DEMO_MODE=1 for a public demo.");

const timeZone = env.SHOP_TIMEZONE ?? "Europe/London";
const db = openDb(env.DATABASE_PATH ?? "data/shop.db");
seedServices(db);
if (demo) seedDemoBookings(db, shopNow(timeZone).date);

const staticDir = resolve("dist");
const port = Number(env.PORT ?? 3000);
createApp({
  db, password, timeZone, demo, secure: production,
  // Without SESSION_SECRET, staff are signed out whenever the server restarts.
  secret: env.SESSION_SECRET ?? randomBytes(32).toString("hex"),
  staticDir: existsSync(staticDir) ? staticDir : undefined,
}).listen(port, () => console.log(`Listening on http://localhost:${port}`));
