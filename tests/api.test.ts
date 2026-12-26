import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../server/app.ts";
import { openDb } from "../server/db.ts";
import { seedServices } from "../server/seed.ts";
import { freeSlots } from "../server/slots.ts";
import { shopNow } from "../server/time.ts";

const MONDAY = "2026-06-01";
const SUNDAY = "2026-06-07";
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  const db = openDb(":memory:");
  seedServices(db);
  app = createApp({ db, password: "pw", secret: "s", timeZone: "UTC", now: () => new Date(`${MONDAY}T10:10:00Z`) });
});

// Service 2 is the 60-minute brake service.
const book = (over = {}) => request(app).post("/api/bookings")
  .send({ serviceId: 2, date: "2026-06-02", start: 600, name: "Ana", email: "ana@example.com", ...over });

async function staff() {
  const agent = request.agent(app);
  await agent.post("/api/session").send({ password: "pw" }).expect(200);
  return agent;
}

describe("slots", () => {
  const now = { date: MONDAY, minute: 610 };
  it("hides past times today and ends jobs by closing", () => {
    const slots = freeSlots(MONDAY, 60, [], now);
    expect(slots[0]).toBe(630);
    expect(slots.at(-1)).toBe(1020);
  });
  it("allows back-to-back jobs but no overlap", () => {
    const slots = freeSlots("2026-06-02", 60, [{ start: 600, end: 660 }], now);
    expect(slots).toContain(540);
    expect(slots).toContain(660);
    expect(slots).not.toContain(570);
    expect(slots).not.toContain(630);
  });
  it("is closed on Sundays", () => expect(freeSlots(SUNDAY, 30, [], now)).toEqual([]));
  it("reads the clock in the shop's time zone", () => {
    expect(shopNow("Asia/Tokyo", new Date("2026-06-01T16:30:00Z"))).toEqual({ date: "2026-06-02", minute: 90 });
  });
});

describe("booking", () => {
  it("books, then removes the time from availability", async () => {
    await book().expect(201);
    const { body } = await request(app).get("/api/availability?service=2&from=2026-06-02").expect(200);
    expect(body[0].slots).not.toContain(600);
  });
  it("gives a contested slot to exactly one customer", async () => {
    const codes = (await Promise.all(Array.from({ length: 8 }, () => book()))).map((r) => r.status);
    expect(codes.filter((c) => c === 201)).toHaveLength(1);
    expect(codes.filter((c) => c === 409)).toHaveLength(7);
  });
  it.each([
    ["bad email", { email: "nope" }, 400], ["missing name", { name: " " }, 400],
    ["impossible date", { date: "2026-02-31" }, 400], ["too far ahead", { date: "2027-06-02" }, 400],
    ["off-grid time", { start: 605 }, 409], ["past date", { date: "2026-05-29" }, 409],
    ["closed day", { date: SUNDAY }, 409], ["unknown service", { serviceId: 99 }, 404],
  ])("rejects %s", async (_label, over, status) => { await book(over).expect(status); });
  it("lets the customer cancel once, which frees the slot", async () => {
    const { ref } = (await book()).body;
    await request(app).post(`/api/bookings/${ref}/cancel`).expect(200);
    await request(app).post(`/api/bookings/${ref}/cancel`).expect(409);
    await book().expect(201);
  });
});

describe("staff", () => {
  it("blocks visitors, wrong passwords and forged cookies", async () => {
    await request(app).get("/api/admin/bookings").expect(401);
    await request(app).post("/api/session").send({ password: "x" }).expect(401);
    await request(app).get("/api/admin/bookings").set("Cookie", `shop_session=${Date.now() + 1e6}.forged`).expect(401);
  });
  it("searches bookings and updates status", async () => {
    await book();
    const agent = await staff();
    const { body } = await agent.get("/api/admin/bookings?q=ANA").expect(200);
    expect(body).toHaveLength(1);
    await agent.patch(`/api/admin/bookings/${body[0].id}`).send({ status: "completed" }).expect(200);
    expect((await agent.get("/api/admin/bookings?status=booked")).body).toHaveLength(0);
  });
  it("won't restore a cancelled booking over a newer one", async () => {
    const { ref } = (await book()).body;
    await request(app).post(`/api/bookings/${ref}/cancel`);
    await book();
    const agent = await staff();
    const old = (await agent.get("/api/admin/bookings?status=cancelled")).body[0];
    await agent.patch(`/api/admin/bookings/${old.id}`).send({ status: "booked" }).expect(409);
  });
  it("keeps the agreed price when a service changes", async () => {
    const { ref } = (await book()).body;
    const agent = await staff();
    await agent.put("/api/admin/services/2").send({ name: "Brakes", duration: 60, price_cents: 9900, active: false }).expect(200);
    expect((await request(app).get(`/api/bookings/${ref}`)).body.price_cents).toBe(4500);
    expect((await request(app).get("/api/services")).body.map((s: any) => s.id)).not.toContain(2);
  });
});
