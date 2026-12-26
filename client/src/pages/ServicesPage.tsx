import { useState, type FormEvent } from "react";
import { api, useApi, type Service } from "../api";
import { duration, money } from "../format";

const BLANK: Service = { id: 0, name: "", description: "", duration: 60, price_cents: 0, active: 1 };

export function ServicesPage() {
  const { data, error, reload } = useApi<Service[]>("/admin/services");
  const [editing, setEditing] = useState<Service | null>(null);

  return (
    <>
      <div className="row"><h1>Services</h1><button className="primary" onClick={() => setEditing(BLANK)}>Add service</button></div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className={editing ? "split" : ""}>
        <ul className="services">
          {data?.map((s) => (
            <li key={s.id} className={s.active ? "" : "off"}>
              <span className="job-name"><strong>{s.name}</strong><small>{s.active ? s.description : "Hidden from customers"}</small></span>
              <span className="job-cost"><strong>{money(s.price_cents)}</strong><small>{duration(s.duration)}</small></span>
              <button aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}>Edit</button>
            </li>
          ))}
        </ul>
        {editing && <ServiceForm key={editing.id} service={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      </div>
    </>
  );
}

function ServiceForm({ service: s, onClose, onSaved }: { service: Service; onClose: () => void; onSaved: () => void }) {
  const [error, setError] = useState("");

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = {
      name: f.get("name"), description: f.get("description"), duration: Number(f.get("duration")),
      price_cents: Math.round(Number(f.get("price")) * 100), active: f.has("active"),
    };
    api(s.id ? `/admin/services/${s.id}` : "/admin/services", s.id ? "PUT" : "POST", body).then(onSaved, (err) => setError(err.message));
  }

  return (
    <form className="panel stack" onSubmit={submit}>
      <h2>{s.id ? "Edit service" : "Add service"}</h2>
      <label>Name<input name="name" defaultValue={s.name} maxLength={60} required /></label>
      <label>Description<input name="description" defaultValue={s.description} maxLength={160} /></label>
      <label>Minutes<input name="duration" type="number" min={15} max={360} step={15} defaultValue={s.duration} required /></label>
      <label>Price (£)<input name="price" type="number" min={0} step="0.01" defaultValue={s.price_cents / 100} required /></label>
      <label className="check"><input name="active" type="checkbox" defaultChecked={Boolean(s.active)} />Customers can book this</label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary">Save service</button>
      <button type="button" onClick={onClose}>Discard changes</button>
    </form>
  );
}
