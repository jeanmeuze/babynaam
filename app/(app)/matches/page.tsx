"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { FullName, useShell } from "@/components/Shell";

type Match = { id: number; name: string; origin: string; addedBy: number | null; myPos: number; partnerPos: number };
type View = "mine" | "theirs" | "together";

function SortableRow({ m, pos, partnerPos, partnerName, onRemove }: { m: Match; pos: number; partnerPos: number; partnerName: string; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: m.id });
  return (
    <li
      ref={setNodeRef}
      className={`row ${isDragging ? "dragging" : ""}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button className="handle" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label="Verslepen">
        <svg viewBox="0 0 24 24" fill="currentColor">
          <circle cx="9" cy="6" r="1.6" />
          <circle cx="15" cy="6" r="1.6" />
          <circle cx="9" cy="12" r="1.6" />
          <circle cx="15" cy="12" r="1.6" />
          <circle cx="9" cy="18" r="1.6" />
          <circle cx="15" cy="18" r="1.6" />
        </svg>
      </button>
      <span className="pos medal">{pos}</span>
      <div className="row-name">
        <FullName name={m.name} />
      </div>
      <div className="other">
        {partnerName}
        <br />
        <b>#{partnerPos}</b>
      </div>
      <button className="x" onClick={onRemove} aria-label="Verwijderen" title="Toch niet">
        ×
      </button>
    </li>
  );
}

export default function MatchesPage() {
  const { couple, toast, refresh } = useShell();
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [mine, setMine] = useState<number[]>([]);
  const [theirs, setTheirs] = useState<number[]>([]);
  const [view, setView] = useState<View>("mine");

  const load = useCallback(async () => {
    const r = await fetch("/api/matches", { cache: "no-store" });
    if (!r.ok) return;
    const d = await r.json();
    setMatches(d.matches);
    setMine(d.mine);
    setTheirs(d.theirs);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  const byId = useMemo(() => new Map((matches ?? []).map((m) => [m.id, m])), [matches]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 80, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  async function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const next = arrayMove(mine, mine.indexOf(Number(active.id)), mine.indexOf(Number(over.id)));
    setMine(next);
    const r = await fetch("/api/rank", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ order: next }),
    });
    if (!r.ok) toast("Volgorde opslaan mislukt");
  }

  async function remove(m: Match) {
    if (!confirm(`${m.name} Maes toch niet? De match verdwijnt dan voor jullie allebei.`)) return;
    await fetch("/api/matches", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nameId: m.id }),
    });
    await load();
    refresh();
  }

  const together = useMemo(() => {
    if (!matches) return [];
    const p1 = new Map(mine.map((id, i) => [id, i + 1]));
    const p2 = new Map(theirs.map((id, i) => [id, i + 1]));
    return [...matches]
      .map((m) => ({ m, score: (p1.get(m.id) ?? 99) + (p2.get(m.id) ?? 99) }))
      .sort((a, b) => a.score - b.score)
      .map((x) => x.m);
  }, [matches, mine, theirs]);

  if (!matches) return <main className="page"><div className="empty">Laden…</div></main>;

  const partner = couple.partner.name;
  const posMine = (id: number) => mine.indexOf(id) + 1;
  const posTheirs = (id: number) => theirs.indexOf(id) + 1;

  return (
    <main className="page">
      <h1>Matches</h1>
      <p className="sub">
        {matches.length === 0
          ? "Nog geen matches. Blijf swipen!"
          : `${matches.length} ${matches.length === 1 ? "naam" : "namen"} waar jullie allebei ja op zeiden.`}
      </p>

      {matches.length > 0 && (
        <>
          <div className="seg">
            <button className={view === "mine" ? "on" : ""} onClick={() => setView("mine")}>
              Mijn volgorde
            </button>
            <button className={view === "theirs" ? "on" : ""} onClick={() => setView("theirs")}>
              Van {partner}
            </button>
            <button className={view === "together" ? "on" : ""} onClick={() => setView("together")}>
              Samen
            </button>
          </div>

          {view === "mine" && (
            <>
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={mine} strategy={verticalListSortingStrategy}>
                  <ul className="list">
                    {mine.map((id, i) => {
                      const m = byId.get(id);
                      if (!m) return null;
                      return (
                        <SortableRow key={id} m={m} pos={i + 1} partnerPos={posTheirs(id)} partnerName={partner} onRemove={() => remove(m)} />
                      );
                    })}
                  </ul>
                </SortableContext>
              </DndContext>
              <p className="hint">Sleep aan de bolletjes om jouw favorieten bovenaan te zetten.</p>
            </>
          )}

          {view === "theirs" && (
            <>
              <ul className="list">
                {theirs.map((id, i) => {
                  const m = byId.get(id);
                  if (!m) return null;
                  return (
                    <li key={id} className="row">
                      <span className="pos medal">{i + 1}</span>
                      <div className="row-name">
                        <FullName name={m.name} />
                      </div>
                      <div className="other">
                        Jij
                        <br />
                        <b>#{posMine(id)}</b>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="hint">Zo rangschikt {partner} jullie matches.</p>
            </>
          )}

          {view === "together" && (
            <>
              <ul className="list">
                {together.map((m, i) => (
                  <li key={m.id} className="row">
                    <span className="pos medal">{i + 1}</span>
                    <div className="row-name">
                      <FullName name={m.name} />
                    </div>
                    <div className="other">
                      jij #{posMine(m.id)}
                      <br />
                      {partner} #{posTheirs(m.id)}
                    </div>
                  </li>
                ))}
              </ul>
              <p className="hint">Gecombineerde rangschikking van jullie twee.</p>
            </>
          )}
        </>
      )}
    </main>
  );
}
