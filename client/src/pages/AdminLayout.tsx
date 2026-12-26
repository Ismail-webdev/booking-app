import { useState, type FormEvent } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { api, useApi, type Config } from "../api";

/** Wraps every staff page: shows the sign-in form until there is a session. */
export function AdminLayout() {
  const config = useApi<Config>("/config");
  const session = useApi<{ signedIn: boolean }>("/session");
  const error = config.error || session.error;

  if (error) return <main className="narrow"><p className="error" role="alert">{error}</p></main>;
  if (!session.data || !config.data) return null;
  if (!session.data.signedIn) return <SignIn demo={config.data.demo} onDone={session.reload} />;

  return (
    <>
      <header className="bar">
        <Link className="brand" to="/">Spindle</Link>
        <nav>
          <NavLink to="/admin" end>Schedule</NavLink>
          <NavLink to="/admin/bookings">Bookings</NavLink>
          <NavLink to="/admin/services">Services</NavLink>
        </nav>
        <button onClick={() => api("/session", "DELETE").then(session.reload)}>Sign out</button>
      </header>
      <main className="wrap"><Outlet context={config.data} /></main>
    </>
  );
}

function SignIn({ demo, onDone }: { demo: boolean; onDone: () => void }) {
  const [password, setPassword] = useState(demo ? "demo1234" : "");
  const [error, setError] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    api("/session", "POST", { password }).then(onDone, (err) => setError(err.message));
  }

  return (
    <>
      <header className="bar"><Link className="brand" to="/">Spindle bike workshop</Link></header>
      <main className="narrow">
        <h1>Staff sign-in</h1>
        <form className="stack" onSubmit={submit}>
          <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          {demo && <p className="hint">Demo password: demo1234. All bookings are invented.</p>}
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary">Sign in</button>
        </form>
      </main>
    </>
  );
}
