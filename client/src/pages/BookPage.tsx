import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, useApi, type Config, type Service } from "../api";
import { Bicycle } from "../Bicycle";
import { addDays, dayNumber, duration, longDate, money, shortDate, time, weekdayName } from "../format";

type Day = { date: string; open: boolean; slots: number[] };

export function BookPage() {
  const config = useApi<Config>("/config");
  const services = useApi<Service[]>("/services");

  return (
    <>
      <header className="hero">
        <div className="hero-inner">
          <div>
            <Link className="brand" to="/">Spindle bike workshop</Link>
            <h1>Book your bike in for a repair</h1>
            <p>Pick the job and a time. Drop the bike off at the start and collect it when it’s done.</p>
          </div>
          <Bicycle />
        </div>
      </header>
      <main className="wrap">
        {(config.error || services.error) && <p className="error" role="alert">{config.error || services.error}</p>}
        {config.data && services.data && <BookingForm config={config.data} services={services.data} />}
      </main>
      <footer className="foot">
        <span>Monday to Friday 09:00 to 18:00, Saturday 10:00 to 16:00</span>
        <Link to="/admin">Staff sign-in</Link>
      </footer>
    </>
  );
}

function BookingForm({ config, services }: { config: Config; services: Service[] }) {
  const navigate = useNavigate();
  const [service, setService] = useState<Service | null>(null);
  const [slot, setSlot] = useState<{ date: string; start: number } | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);

  function chooseService(s: Service) {
    setService(s);
    setSlot(null); // a longer job may not fit the time picked before
    setError("");
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!service || !slot) return;
    const details = Object.fromEntries(new FormData(e.currentTarget));
    setSaving(true);
    setError("");
    try {
      const { ref } = await api<{ ref: string }>("/bookings", "POST", { ...details, serviceId: service.id, ...slot });
      navigate(`/booking/${ref}`, { state: { justBooked: true } });
    } catch (err) {
      setError((err as Error).message);
      setRefresh((n) => n + 1); // the slot may be gone, so show fresh times
      setSaving(false);
    }
  }

  return (
    <div className="booking">
      <div>
        <fieldset className="jobs">
          <legend>What needs doing?</legend>
          {services.map((s) => (
            <label key={s.id} className="job">
              <input type="radio" name="service" checked={service?.id === s.id} onChange={() => chooseService(s)} />
              <span className="job-name"><strong>{s.name}</strong><small>{s.description}</small></span>
              <span className="job-cost"><strong>{money(s.price_cents)}</strong><small>{duration(s.duration)}</small></span>
            </label>
          ))}
        </fieldset>
        {service && (
          <SlotPicker key={`${service.id}-${refresh}`} service={service} config={config} initialDate={slot?.date}
            value={slot} onChange={(s) => { setSlot(s); setError(""); }} />
        )}
      </div>

      <form className="details" onSubmit={submit}>
        <h2>Your booking</h2>
        <dl>
          <dt>Job</dt><dd>{service?.name ?? "Not chosen yet"}</dd>
          <dt>When</dt><dd>{slot ? `${shortDate(slot.date)}, ${time(slot.start)}` : "Not chosen yet"}</dd>
          <dt>Price</dt><dd>{service ? `${money(service.price_cents)}, pay on collection` : "–"}</dd>
        </dl>
        <label>Name<input name="name" autoComplete="name" maxLength={80} required /></label>
        <label>Email<input name="email" type="email" autoComplete="email" maxLength={120} required /></label>
        <label>Phone (optional)<input name="phone" type="tel" autoComplete="tel" maxLength={30} /></label>
        <label>Anything we should know? (optional)<textarea name="notes" rows={2} maxLength={500} /></label>
        {config.demo && <p className="hint">This is a demo. Use made-up details: anyone can open the staff view.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={!service || !slot || saving}>
          {saving ? "Booking…" : !service ? "Choose a job first" : !slot ? "Choose a time first" : "Book this repair"}
        </button>
      </form>
    </div>
  );
}

function SlotPicker({ service, config, initialDate, value, onChange }: {
  service: Service; config: Config; initialDate?: string;
  value: { date: string; start: number } | null; onChange: (s: { date: string; start: number } | null) => void;
}) {
  const last = addDays(config.today, config.maxDays);
  const startOf = (d: string) => {
    let from = config.today;
    while (addDays(from, 7) <= d) from = addDays(from, 7);
    return from;
  };
  const [from, setFrom] = useState(startOf(initialDate ?? config.today));
  const [picked, setPicked] = useState<string | null>(initialDate ?? null);
  const { data, error } = useApi<Day[]>(`/availability?service=${service.id}&from=${from}`);

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!data) return <p className="hint">Checking free times…</p>;

  // Until the customer picks a day, open on the first one with space.
  const day = data.find((d) => d.date === picked) ?? data.find((d) => d.slots.length > 0);
  const move = (days: number) => { setFrom(addDays(from, days)); setPicked(null); onChange(null); };

  return (
    <section className="slots">
      <div className="row">
        <h2>When suits you?</h2>
        <div className="pager">
          <button type="button" onClick={() => move(-7)} disabled={from === config.today}>Earlier</button>
          <button type="button" onClick={() => move(7)} disabled={addDays(from, 7) > last}>Later</button>
        </div>
      </div>
      <div className="days">
        {data.map((d) => (
          <button type="button" key={d.date} aria-pressed={d.date === day?.date} disabled={!d.slots.length}
            aria-label={`${longDate(d.date)}, ${d.slots.length} times free`}
            onClick={() => { setPicked(d.date); onChange(null); }}>
            <span>{weekdayName(d.date)}</span>
            <strong>{dayNumber(d.date)}</strong>
            <small>{!d.open ? "Closed" : d.slots.length ? `${d.slots.length} free` : "Full"}</small>
          </button>
        ))}
      </div>
      {day ? (
        <>
          <h3>{longDate(day.date)}</h3>
          <div className="times">
            {day.slots.map((start) => (
              <button type="button" key={start} aria-pressed={value?.date === day.date && value.start === start}
                onClick={() => onChange({ date: day.date, start })}>{time(start)}</button>
            ))}
            {!day.slots.length && <p>This day has filled up. Choose another.</p>}
          </div>
        </>
      ) : <p>Nothing free these seven days. Try later dates.</p>}
    </section>
  );
}
