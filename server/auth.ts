import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

const COOKIE = "shop_session";
const MAX_AGE = 8 * 60 * 60 * 1000;

const digest = (s: string) => createHash("sha256").update(s).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

export function createAuth(opts: { password: string; secret: string; secure: boolean }) {
  const sign = (v: string) => createHmac("sha256", opts.secret).update(v).digest("base64url");
  const cookie = { httpOnly: true, sameSite: "strict" as const, secure: opts.secure, path: "/" };

  const signedIn = (req: Request) => {
    const raw = req.headers.cookie?.split("; ").find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
    const [expires, mac] = raw?.split(".") ?? [];
    return Boolean(expires && mac && same(mac, sign(expires)) && Number(expires) > Date.now());
  };

  return {
    signedIn,
    checkPassword: (p: unknown) => typeof p === "string" && same(p, opts.password),
    signIn(res: Response) {
      const expires = String(Date.now() + MAX_AGE);
      res.cookie(COOKIE, `${expires}.${sign(expires)}`, { ...cookie, maxAge: MAX_AGE });
    },
    signOut: (res: Response) => void res.clearCookie(COOKIE, cookie),
    require(req: Request, res: Response, next: NextFunction) {
      if (signedIn(req)) next();
      else res.status(401).json({ error: "Please sign in." });
    },
  };
}

/** Fixed-window limiter, held in memory: enough for a single server. */
export function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, { count: number; resets: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    if (hits.size > 5000) for (const [k, v] of hits) if (v.resets < now) hits.delete(k);
    const key = req.ip ?? "";
    let hit = hits.get(key);
    if (!hit || hit.resets < now) hits.set(key, (hit = { count: 0, resets: now + windowMs }));
    if (++hit.count > max) res.status(429).json({ error: "Too many attempts. Wait a few minutes and try again." });
    else next();
  };
}
