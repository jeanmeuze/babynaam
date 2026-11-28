"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Couple } from "@/lib/auth.ts";

export const LAST_NAME = "Maes";

type Ctx = {
  couple: Couple;
  celebrate: (names: string[]) => void;
  refresh: () => void;
  toast: (msg: string) => void;
};
const ShellCtx = createContext<Ctx | null>(null);
export const useShell = () => useContext(ShellCtx)!;

export function FullName({ name }: { name: string }) {
  return (
    <>
      {name} <span>{LAST_NAME}</span>
    </>
  );
}

const COLORS = ["#9cc7e8", "#1f3a5f", "#e3a52b", "#22a463", "#f2b5c4", "#ffffff"];

function Confetti() {
  const pieces = Array.from({ length: 70 }, (_, i) => i);
  return (
    <div className="confetti">
      {pieces.map((i) => (
        <i
          key={i}
          style={{
            left: `${Math.random() * 100}%`,
            background: COLORS[i % COLORS.length],
            animationDuration: `${1.8 + Math.random() * 1.8}s`,
            animationDelay: `${Math.random() * 0.5}s`,
          }}
        />
      ))}
    </div>
  );
}

const icons = {
  swipe: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="3" width="14" height="18" rx="3" />
      <path d="M9 12h6M12 9v6" />
    </svg>
  ),
  heart: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
    </svg>
  ),
  plus: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  ),
};

export default function Shell({ couple, children }: { couple: Couple; children: React.ReactNode }) {
  const path = usePathname();
  const [matchCount, setMatchCount] = useState<number | null>(null);
  const [overlay, setOverlay] = useState<string[] | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const celebrate = useCallback((names: string[]) => {
    if (!names.length) return;
    setOverlay(names);
    if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
    if (document.hidden && "Notification" in window && Notification.permission === "granted") {
      new Notification("Nieuwe match! 💙", { body: names.map((n) => `${n} ${LAST_NAME}`).join(", ") });
    }
  }, []);

  const poll = useCallback(async () => {
    try {
      const r = await fetch("/api/notifications", { cache: "no-store" });
      if (r.status === 401) return void (window.location.href = "/login");
      if (!r.ok) return;
      const d = await r.json();
      setMatchCount(d.matchCount);
      if (d.unseen?.length) {
        celebrate(d.unseen.map((u: { name: string }) => u.name));
        await fetch("/api/notifications", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ids: d.unseen.map((u: { id: number }) => u.id) }),
        });
      }
    } catch {
      /* offline */
    }
  }, [celebrate]);

  useEffect(() => {
    poll();
    const t = setInterval(poll, 12000);
    const onVis = () => !document.hidden && poll();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [poll]);

  const tabs = [
    { href: "/", label: "Swipen", icon: icons.swipe },
    { href: "/matches", label: "Matches", icon: icons.heart, badge: matchCount },
    { href: "/toevoegen", label: "Toevoegen", icon: icons.plus },
  ];

  return (
    <ShellCtx.Provider value={{ couple, celebrate, refresh: poll, toast }}>
      <div className="app">
        <header className="topbar">
          <div className="brand">
            … <span>Maes</span>
          </div>
          <Link href="/profiel" className="who">
            <span className="avatar">{couple.me.name.charAt(0).toUpperCase()}</span>
            {couple.me.name}
          </Link>
        </header>
        {children}
      </div>
      <nav className="nav">
        <div className="nav-inner">
          {tabs.map((t) => (
            <Link key={t.href} href={t.href} className={path === t.href ? "active" : ""}>
              {t.icon}
              {t.label}
              {!!t.badge && <span className="badge soft">{t.badge}</span>}
            </Link>
          ))}
        </div>
      </nav>
      {toastMsg && <div className="toast">{toastMsg}</div>}
      {overlay && (
        <>
          <Confetti />
          <div className="overlay" onClick={() => setOverlay(null)}>
            <div className="overlay-box" onClick={(e) => e.stopPropagation()}>
              <div className="kicker">Jullie zijn het eens</div>
              <div className="title">Het is een match!</div>
              <div className="match-name">
                <FullName name={overlay[0]} />
              </div>
              {overlay.length > 1 && (
                <div className="more">
                  en ook: {overlay.slice(1).map((n) => `${n} ${LAST_NAME}`).join(", ")}
                </div>
              )}
              <div className="overlay-actions">
                <button className="btn light" onClick={() => setOverlay(null)}>
                  Verder swipen
                </button>
                <Link className="btn ghost" style={{ color: "white", borderColor: "#ffffff55" }} href="/matches" onClick={() => setOverlay(null)}>
                  Naar matches
                </Link>
              </div>
            </div>
          </div>
        </>
      )}
    </ShellCtx.Provider>
  );
}
