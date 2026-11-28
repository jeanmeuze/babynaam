"use client";

import { useEffect, useState } from "react";

type User = { id: number; name: string };

export default function LoginPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [pick, setPick] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/users")
      .then((r) => r.json())
      .then((d) => setUsers(d.users ?? []))
      .catch(() => setErr("Kan geen verbinding maken met de database"));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!pick) return setErr("Kies eerst wie je bent");
    setBusy(true);
    setErr("");
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId: pick, password: code }),
    });
    setBusy(false);
    if (r.ok) window.location.href = "/";
    else setErr((await r.json()).error ?? "Inloggen mislukt");
  }

  return (
    <form className="login" onSubmit={submit}>
      <h1>
        Ons manneke
        <br />
        … Maes
      </h1>
      <p>Swipe samen door duizenden jongensnamen.</p>
      <div className="pick">
        {users.map((u) => (
          <button type="button" key={u.id} className={pick === u.id ? "on" : ""} onClick={() => setPick(u.id)}>
            {u.name}
          </button>
        ))}
      </div>
      <input
        className="input"
        type="password"
        placeholder="Gezinscode"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        autoComplete="current-password"
      />
      <button className="btn" disabled={busy}>
        {busy ? "Even geduld…" : "Starten"}
      </button>
      {err && <div className="msg err">{err}</div>}
    </form>
  );
}
