import { useState } from "react";
import { api, type Booking, type Status } from "./api";
import { duration, longDate, money, STATUS_LABEL, time } from "./format";

const ACTIONS: Record<Status, [Status, string][]> = {
  booked: [["completed", "Mark completed"], ["no_show", "Mark no-show"], ["cancelled", "Cancel booking"]],
  completed: [["booked", "Undo: back to booked"]],
  no_show: [["booked", "Undo: back to booked"]],
  cancelled: [["booked", "Restore booking"]],
};

/** One booking's details and status buttons, shared by Schedule and Bookings. */
export function BookingPanel({ booking: b, onChanged, onClose }: { booking: Booking; onChanged: () => void; onClose: () => void }) {
  const [error, setError] = useState("");
  const setStatus = (status: Status) =>
    api(`/admin/bookings/${b.id}`, "PATCH", { status }).then(() => { setError(""); onChanged(); }, (e) => setError(e.message));

  return (
    <aside className="panel" aria-label="Booking details">
      <div className="row"><h2>{b.name}</h2><button onClick={onClose}>Close</button></div>
      <p><span className={`status ${b.status}`}>{STATUS_LABEL[b.status]}</span></p>
      <dl>
        <dt>Job</dt><dd>{b.service}, {money(b.price_cents)}</dd>
        <dt>When</dt><dd>{longDate(b.date)}, {time(b.start)} to {time(b.end)} ({duration(b.end - b.start)})</dd>
        <dt>Email</dt><dd><a href={`mailto:${b.email}`}>{b.email}</a></dd>
        {b.phone && <><dt>Phone</dt><dd><a href={`tel:${b.phone}`}>{b.phone}</a></dd></>}
        {b.notes && <><dt>Notes</dt><dd>{b.notes}</dd></>}
      </dl>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="stack">
        {ACTIONS[b.status].map(([status, label], i) => (
          <button key={status} className={status === "cancelled" ? "danger" : i === 0 ? "primary" : ""} onClick={() => setStatus(status)}>{label}</button>
        ))}
      </div>
    </aside>
  );
}
