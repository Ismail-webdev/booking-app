import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useApi, type Booking, type Config } from "../api";
import { BookingPanel } from "../BookingPanel";
import { addDays, dayNumber, duration, longDate, money, time, weekdayName, weekStart } from "../format";

const PX_PER_MINUTE = 1.5;

export function SchedulePage() {
  const { today } = useOutletContext<Config>();
  const [date, setDate] = useState(today);
  const [selected, setSelected] = useState<number | null>(null);
  const monday = weekStart(date);
  const week = useApi<Booking[]>(`/admin/bookings?from=${monday}&to=${addDays(monday, 6)}`);
  const hours = useApi<{ start: number; end: number } | null>(`/admin/hours?date=${date}`);

  // Everything on the page is worked out from one week of bookings.
  const live = (week.data ?? []).filter((b) => b.status !== "cancelled");
  const jobs = live.filter((b) => b.date === date).sort((a, b) => a.start - b.start);
  const booking = week.data?.find((b) => b.id === selected);
  const value = jobs.filter((b) => b.status !== "no_show").reduce((sum, b) => sum + b.price_cents, 0);
  const minutes = jobs.reduce((sum, b) => sum + b.end - b.start, 0);

  const go = (d: string) => { setDate(d); setSelected(null); };
  // Old bookings stay visible even if opening hours have changed since.
  const open = hours.data || jobs.length
    ? { start: Math.min(hours.data?.start ?? 1440, ...jobs.map((j) => j.start)), end: Math.max(hours.data?.end ?? 0, ...jobs.map((j) => j.end)) }
    : null;

  return (
    <>
      <div className="row">
        <div>
          <h1>{longDate(date)}</h1>
          <p>{jobs.length
            ? `${jobs.length} ${jobs.length === 1 ? "job" : "jobs"}, ${duration(minutes)} of work, ${money(value)}`
            : "No jobs"}</p>
        </div>
        <div className="pager">
          <button onClick={() => go(addDays(date, -7))}>Previous week</button>
          <button onClick={() => go(today)} disabled={date === today}>Today</button>
          <button onClick={() => go(addDays(date, 7))}>Next week</button>
        </div>
      </div>

      <div className="days">
        {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((d) => {
          const count = live.filter((b) => b.date === d).length;
          return (
            <button key={d} aria-pressed={d === date} onClick={() => go(d)}>
              <span>{weekdayName(d)}</span><strong>{dayNumber(d)}</strong>
              <small>{count} {count === 1 ? "job" : "jobs"}</small>
            </button>
          );
        })}
      </div>

      {(week.error || hours.error) && <p className="error" role="alert">{week.error || hours.error}</p>}
      <div className={booking ? "split" : ""}>
        {open ? (
          <div className="timeline" style={{ height: (open.end - open.start) * PX_PER_MINUTE }}>
            {Array.from({ length: Math.floor((open.end - open.start) / 60) + 1 }, (_, i) => open.start + i * 60).map((m) => (
              <div key={m} className="hour" style={{ top: (m - open.start) * PX_PER_MINUTE }}><span>{time(m)}</span></div>
            ))}
            {jobs.map((b) => (
              <button key={b.id} className={`block ${b.status}`} aria-pressed={b.id === selected} onClick={() => setSelected(b.id)}
                style={{ top: (b.start - open.start) * PX_PER_MINUTE + 1, height: (b.end - b.start) * PX_PER_MINUTE - 3 }}>
                <span><strong>{b.service}</strong> {b.name}</span>
                <small>{time(b.start)} to {time(b.end)}</small>
              </button>
            ))}
          </div>
        ) : hours.data === null && week.data && <p className="empty">The workshop is closed on this day.</p>}
        {booking && <BookingPanel key={booking.id} booking={booking} onChanged={week.reload} onClose={() => setSelected(null)} />}
      </div>
    </>
  );
}
