import { useCallback, useEffect, useState } from "react";

export type Service = { id: number; name: string; description: string; duration: number; price_cents: number; active?: number };
export type Status = "booked" | "completed" | "no_show" | "cancelled";
export type Booking = {
  id: number; ref: string; service: string; date: string; start: number; end: number; price_cents: number;
  name: string; email: string; phone: string; notes: string; status: Status;
};
export type Config = { today: string; demo: boolean; maxDays: number };

/** Every request goes through here, so errors look the same everywhere. */
export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the workshop. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "Something went wrong. Try again.");
  return data as T;
}

/** Loads data when the component appears, and again whenever `path` changes. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return;
    let current = true; // ignore a slow reply once a newer request has started
    api<T>(path).then(
      (d) => { if (current) { setData(d); setError(""); } },
      (e) => { if (current) setError(e.message); },
    );
    return () => { current = false; };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, reload };
}
