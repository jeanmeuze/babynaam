"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FullName, useShell } from "@/components/Shell";

type Card = { id: number; name: string; origin: string; suggested: boolean };

const ORIGINS: Record<string, string> = {
  Vlaams: "Vlaams · Nederlands",
  Frans: "Frans",
  Engels: "Engels",
  Duits: "Duits",
  Noors: "Noors",
  Zweeds: "Zweeds",
  Deens: "Deens",
  Fins: "Fins",
  IJslands: "IJslands",
  Keltisch: "Keltisch",
  Mythologisch: "Mythologisch",
  Latijn_Grieks: "Latijn · Grieks",
  Italiaans_Spaans: "Zuid-Europees",
  Slavisch: "Slavisch",
  Hongaars_Baltisch: "Hongaars · Baltisch",
  Scandinavisch: "Scandinavisch",
  Eigen: "Zelf toegevoegd",
};

const THRESHOLD = 100;

function SwipeCard({
  card,
  depth,
  exitDir,
  onDecide,
  partnerName,
}: {
  card: Card;
  depth: number;
  exitDir: number;
  onDecide: (liked: boolean) => void;
  partnerName: string;
}) {
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const start = useRef<{ x: number; y: number } | null>(null);
  const isTop = depth === 0;

  const onDown = (e: React.PointerEvent) => {
    if (!isTop || exitDir) return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY };
    setDrag({ x: 0, y: 0, active: true });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y, active: true });
  };
  const onUp = () => {
    if (!start.current) return;
    start.current = null;
    if (Math.abs(drag.x) > THRESHOLD) onDecide(drag.x > 0);
    else setDrag({ x: 0, y: 0, active: false });
  };

  let transform: string;
  let transition = "transform 0.3s cubic-bezier(.2,.8,.3,1)";
  if (isTop && exitDir) {
    transform = `translate(${exitDir * 650}px, ${drag.y + 40}px) rotate(${exitDir * 28}deg)`;
    transition = "transform 0.32s ease-in";
  } else if (isTop) {
    transform = `translate(${drag.x}px, ${drag.y * 0.4}px) rotate(${drag.x / 16}deg)`;
    if (drag.active) transition = "none";
  } else {
    transform = `translateY(${depth * 12}px) scale(${1 - depth * 0.045})`;
  }

  const progress = isTop ? (exitDir ? exitDir : Math.max(-1, Math.min(1, drag.x / THRESHOLD))) : 0;

  return (
    <div
      className={`card ${isTop ? "top" : ""}`}
      style={{ transform, transition, zIndex: 10 - depth, opacity: depth > 2 ? 0 : 1 }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <div className="card-origin">{ORIGINS[card.origin] ?? card.origin}</div>
      <div className="stamp yes" style={{ opacity: Math.max(0, progress) }}>
        JA
      </div>
      <div className="stamp no" style={{ opacity: Math.max(0, -progress) }}>
        NEE
      </div>
      <div className="card-name">
        {card.name}
        <span className="last">Maes</span>
      </div>
      {card.suggested && <div className="card-suggest">💙 Voorgesteld door {partnerName}</div>}
    </div>
  );
}

export default function SwipePage() {
  const { couple, celebrate, refresh, toast } = useShell();
  const [cards, setCards] = useState<Card[]>([]);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [exit, setExit] = useState<{ id: number; dir: number } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const fetching = useRef(false);
  const cardsRef = useRef<Card[]>([]);
  cardsRef.current = cards;

  const load = useCallback(async () => {
    if (fetching.current) return;
    fetching.current = true;
    try {
      const exclude = cardsRef.current.map((c) => c.id).join(",");
      const r = await fetch(`/api/deck?limit=25&exclude=${exclude}`, { cache: "no-store" });
      if (r.status === 401) return void (window.location.href = "/login");
      const d = await r.json();
      setRemaining(d.remaining);
      setCards((cur) => {
        const ids = new Set(cur.map((c) => c.id));
        return [...cur, ...(d.cards as Card[]).filter((c) => !ids.has(c.id))];
      });
    } finally {
      fetching.current = false;
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (loaded && cards.length < 8 && (remaining ?? 1) > cards.length) load();
  }, [cards.length, loaded, remaining, load]);

  const decide = useCallback(
    (liked: boolean) => {
      const card = cardsRef.current[0];
      if (!card || exit) return;
      setExit({ id: card.id, dir: liked ? 1 : -1 });
      setTimeout(() => {
        setCards((c) => c.filter((x) => x.id !== card.id));
        setRemaining((r) => (r == null ? r : r - 1));
        setExit(null);
      }, 300);
      setCanUndo(true);
      fetch("/api/swipe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nameId: card.id, liked }),
      })
        .then((r) => r.json())
        .then((d) => {
          if (d.match) {
            celebrate([card.name]);
            refresh();
          }
        })
        .catch(() => toast("Opslaan mislukt — check je verbinding"));
    },
    [exit, celebrate, refresh, toast]
  );

  const undo = async () => {
    setCanUndo(false);
    const r = await fetch("/api/undo", { method: "POST" });
    const d = await r.json();
    if (d.card) {
      setCards((c) => [d.card, ...c.filter((x) => x.id !== d.card.id)]);
      setRemaining((x) => (x == null ? x : x + 1));
      refresh();
    } else toast("Niets om ongedaan te maken");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") decide(true);
      if (e.key === "ArrowLeft") decide(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [decide]);

  const visible = cards.slice(0, 3);

  return (
    <main className="page deck-wrap">
      {!loaded ? (
        <div className="empty">Namen laden…</div>
      ) : cards.length === 0 ? (
        <div className="empty">
          <div className="big">🎉</div>
          <p>
            Je hebt alle namen gezien!
            <br />
            Voeg zelf namen toe of bekijk jullie matches.
          </p>
        </div>
      ) : (
        <>
          <div className="deck">
            {visible
              .map((card, i) => (
                <SwipeCard
                  key={card.id}
                  card={card}
                  depth={i}
                  exitDir={exit?.id === card.id ? exit.dir : 0}
                  onDecide={decide}
                  partnerName={couple.partner.name}
                />
              ))
              .reverse()}
          </div>
          <div className="actions">
            <button className="round small" onClick={undo} disabled={!canUndo} aria-label="Ongedaan maken" title="Ongedaan maken">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 14 4 9l5-5" />
                <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
              </svg>
            </button>
            <button className="round big no" onClick={() => decide(false)} aria-label="Nee">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
            <button className="round big yes" onClick={() => decide(true)} aria-label="Ja">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 21s-8-4.9-8-11.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8C20 16.1 12 21 12 21z" />
              </svg>
            </button>
            <span style={{ width: 48 }} />
          </div>
          {remaining != null && <div className="progress">Nog {remaining.toLocaleString("nl-BE")} namen</div>}
        </>
      )}
    </main>
  );
}
