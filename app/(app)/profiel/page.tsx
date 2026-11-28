"use client";

import { useEffect, useState } from "react";
import { useShell } from "@/components/Shell";

type Origin = { key: string; label: string; total: number; unseen: number; enabled: boolean };

function OriginToggles({ partner }: { partner: string }) {
  const { toast } = useShell();
  const [origins, setOrigins] = useState<Origin[] | null>(null);

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setOrigins(d.origins));
  }, []);

  async function toggle(key: string) {
    if (!origins) return;
    const next = origins.map((o) => (o.key === key ? { ...o, enabled: !o.enabled } : o));
    if (!next.some((o) => o.enabled)) return toast("Laat minstens één herkomst aan");
    setOrigins(next);
    const r = await fetch("/api/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ disabled: next.filter((o) => !o.enabled).map((o) => o.key) }),
    });
    if (!r.ok) {
      setOrigins(origins);
      toast((await r.json()).error ?? "Opslaan mislukt");
    }
  }

  if (!origins) return null;
  const on = origins.filter((o) => o.enabled);
  const unseen = on.reduce((s, o) => s + o.unseen, 0);

  return (
    <div className="card-plain">
      <div style={{ fontWeight: 600, marginBottom: 2 }}>Landen &amp; talen</div>
      <div className="sub" style={{ margin: "0 0 10px" }}>
        Geldt voor jullie allebei (ook voor {partner}). Nog {unseen.toLocaleString("nl-BE")} namen te zien.
      </div>
      <ul className="toggles">
        {origins.map((o) => (
          <li key={o.key}>
            <label>
              <span className="t-label">
                {o.label}
                <small>{o.total} namen</small>
              </span>
              <input type="checkbox" className="switch" checked={o.enabled} onChange={() => toggle(o.key)} />
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ProfilePage() {
  const { couple, toast } = useShell();
  const [name, setName] = useState(couple.me.name);
  const [stats, setStats] = useState<{ total: number; swiped: number } | null>(null);
  const [perm, setPerm] = useState<string>("default");

  useEffect(() => {
    fetch("/api/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setStats(d.stats));
    if ("Notification" in window) setPerm(Notification.permission);
    else setPerm("unsupported");
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/users", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (r.ok) {
      toast("Naam opgeslagen");
      setTimeout(() => window.location.reload(), 600);
    } else toast("Opslaan mislukt");
  }

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    window.location.href = "/login";
  }

  async function askNotify() {
    const p = await Notification.requestPermission();
    setPerm(p);
  }

  return (
    <main className="page">
      <h1>Profiel</h1>
      <p className="sub">Je swipet samen met {couple.partner.name}.</p>

      <div className="stack">
        <form className="card-plain stack" onSubmit={save}>
          <label className="sub" style={{ margin: 0 }}>
            Jouw naam in de app
          </label>
          <input className="input" style={{ margin: 0 }} value={name} onChange={(e) => setName(e.target.value)} maxLength={30} />
          <button className="btn" disabled={!name.trim() || name === couple.me.name}>
            Opslaan
          </button>
        </form>

        {stats && (
          <div className="card-plain">
            <b>{stats.swiped.toLocaleString("nl-BE")}</b> van de {stats.total.toLocaleString("nl-BE")} namen bekeken
          </div>
        )}

        <OriginToggles partner={couple.partner.name} />

        {perm !== "unsupported" && (
          <div className="card-plain stack">
            <div>Meldingen op dit toestel wanneer er een nieuwe match is terwijl de app op de achtergrond openstaat.</div>
            {perm === "granted" ? (
              <div className="sub" style={{ margin: 0 }}>✅ Meldingen staan aan</div>
            ) : (
              <button className="btn ghost" onClick={askNotify} disabled={perm === "denied"}>
                {perm === "denied" ? "Geblokkeerd in je browser" : "Meldingen aanzetten"}
              </button>
            )}
          </div>
        )}

        <button className="btn ghost" onClick={logout}>
          Uitloggen
        </button>
      </div>
    </main>
  );
}
