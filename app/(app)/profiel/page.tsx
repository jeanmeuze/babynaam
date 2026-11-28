"use client";

import { useEffect, useState } from "react";
import { useShell } from "@/components/Shell";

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
