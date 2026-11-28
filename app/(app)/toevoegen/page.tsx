"use client";

import { useCallback, useEffect, useState } from "react";
import { FullName, useShell } from "@/components/Shell";

type Mine = { id: number; name: string; partner_liked: boolean | null };

export default function AddPage() {
  const { couple, celebrate, refresh } = useShell();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const [list, setList] = useState<Mine[]>([]);
  const partner = couple.partner.name;

  const load = useCallback(async () => {
    const r = await fetch("/api/names", { cache: "no-store" });
    if (r.ok) setList((await r.json()).names);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setMsg(null);
    const r = await fetch("/api/names", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return setMsg({ text: d.error ?? "Toevoegen mislukt", err: true });
    setName("");
    if (d.match) {
      celebrate([d.name]);
      refresh();
      setMsg({ text: `${partner} had ${d.name} al gekozen — meteen een match!` });
    } else {
      setMsg({
        text: d.existed
          ? `${d.name} stond al in de lijst. Je zegt er ja op en ${partner} krijgt hem als eerstvolgende te zien.`
          : `${d.name} Maes is toegevoegd. ${partner} krijgt hem als eerstvolgende te zien.`,
      });
    }
    load();
  }

  return (
    <main className="page">
      <h1>Naam toevoegen</h1>
      <p className="sub">
        Een eigen idee? Jij zegt er automatisch ja op. Swipet {partner} naar rechts, dan is het een match.
      </p>
      <form onSubmit={submit} className="stack">
        <label className="field">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Voornaam"
            autoCapitalize="words"
            autoComplete="off"
            maxLength={40}
          />
          <span className="suffix">Maes</span>
        </label>
        <button className="btn" disabled={busy || !name.trim()}>
          {busy ? "Toevoegen…" : "Toevoegen"}
        </button>
      </form>
      {msg && <div className={`msg ${msg.err ? "err" : ""}`}>{msg.text}</div>}

      {list.length > 0 && (
        <>
          <div className="section-title">Jouw voorstellen</div>
          <ul className="list">
            {list.map((n) => (
              <li key={n.id} className="row">
                <div className="row-name">
                  <FullName name={n.name} />
                </div>
                {n.partner_liked === true ? (
                  <span className="status match">Match 💙</span>
                ) : n.partner_liked === false ? (
                  <span className="status no">{partner}: nee</span>
                ) : (
                  <span className="status wait">Wacht op {partner}</span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
