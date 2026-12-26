import { useEffect, useState } from "react";
import { useApi, type Booking, type Status } from "../api";
import { BookingPanel } from "../BookingPanel";
import { money, shortDate, STATUS_LABEL, time } from "../format";

export function BookingsPage() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<number | null>(null);

  // Wait for a pause in typing before asking the server.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, error, reload } = useApi<Booking[]>(`/admin/bookings?${new URLSearchParams({ q: query, status })}`);
  const booking = data?.find((b) => b.id === selected);

  return (
    <>
      <h1>Bookings</h1>
      <div className="filters">
        <label>Search<input type="search" placeholder="Name, email or job" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <label>Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            {(Object.keys(STATUS_LABEL) as Status[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className={booking ? "split" : ""}>
        {data && (data.length ? (
          <div className="scroll">
            <table>
              <thead><tr><th>When</th><th>Customer</th><th>Job</th><th className="num">Price</th><th>Status</th></tr></thead>
              <tbody>
                {data.map((b) => (
                  <tr key={b.id} className={b.id === selected ? "on" : ""}>
                    <td>{shortDate(b.date)}, {time(b.start)}</td>
                    <td><button className="link" onClick={() => setSelected(b.id)}>{b.name}</button></td>
                    <td>{b.service}</td>
                    <td className="num">{money(b.price_cents)}</td>
                    <td><span className={`status ${b.status}`}>{STATUS_LABEL[b.status]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.length === 300 && <p className="hint">Showing the latest 300. Search to narrow it down.</p>}
          </div>
        ) : <p className="empty">No bookings match. Try a different search or status.</p>)}
        {booking && <BookingPanel key={booking.id} booking={booking} onChanged={reload} onClose={() => setSelected(null)} />}
      </div>
    </>
  );
}
