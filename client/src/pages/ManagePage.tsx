import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { api, useApi, type Booking } from "../api";
import { longDate, money, time } from "../format";

type Mine = Omit<Booking, "id" | "email" | "phone" | "notes"> & { canCancel: boolean };

export function ManagePage() {
  const { ref } = useParams();
  const justBooked = useLocation().state?.justBooked;
  const { data: b, error, reload } = useApi<Mine>(`/bookings/${encodeURIComponent(ref!)}`);
  const [confirming, setConfirming] = useState(false);
  const [problem, setProblem] = useState("");

  async function cancel() {
    try {
      await api(`/bookings/${encodeURIComponent(ref!)}/cancel`, "POST");
      setConfirming(false);
      setProblem("");
      reload();
    } catch (e) {
      setProblem((e as Error).message);
    }
  }

  const title = !b ? "" : b.status === "cancelled" ? "This booking is cancelled"
    : b.status === "no_show" ? "This booking was missed" : b.status === "completed" ? "This repair is finished"
    : justBooked ? `You’re booked in, ${b.name.split(" ")[0]}` : "Your booking";

  return (
    <>
      <header className="bar"><Link className="brand" to="/">Spindle bike workshop</Link></header>
      <main className="narrow">
        {error && <p className="error" role="alert">{error}</p>}
        {b && (
          <>
            <h1>{title}</h1>
            <div className={`ticket ${b.status}`}>
              <strong className="ticket-time">{time(b.start)}</strong>
              <div><strong>{longDate(b.date)}</strong><p>{b.service}, ready by {time(b.end)}</p><p>{money(b.price_cents)}, pay on collection</p></div>
            </div>
            {b.canCancel && (confirming ? (
              <div className="row start">
                <span>Cancel this booking? Your time goes to someone else.</span>
                <button className="danger" onClick={cancel}>Cancel booking</button>
                <button onClick={() => setConfirming(false)}>Keep it</button>
              </div>
            ) : (
              <><p>Save this page’s link: it’s how you check or cancel the booking.</p>
                <button onClick={() => setConfirming(true)}>Cancel booking</button></>
            ))}
            {problem && <p className="error" role="alert">{problem}</p>}
          </>
        )}
        <p><Link to="/">Book another repair</Link></p>
      </main>
    </>
  );
}
