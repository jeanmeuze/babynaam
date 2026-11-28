import { names1 } from "../data/names-1.ts";
import { names2 } from "../data/names-2.ts";
import { names3 } from "../data/names-3.ts";
import { names4 } from "../data/names-4.ts";

export const BLOCK_SIZE = 30;

export const ORIGIN_LABELS: Record<string, string> = {
  Vlaams: "Vlaams / Nederlands",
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
  Latijn_Grieks: "Latijn / Grieks",
  Italiaans_Spaans: "Zuid-Europees",
  Slavisch: "Slavisch",
  Hongaars_Baltisch: "Hongaars / Baltisch",
  Scandinavisch: "Scandinavisch",
};

// Namen die we liever niet voorstellen
const BLOCKLIST = new Set(
  ["adolf", "dick", "nero", "brutus", "perkele", "jumala", "benito", "narcissus", "tantalus", "fafnir", "fenrir", "surtr", "ymir", "mordred", "cupido", "pluto"]
);

export type SeedName = { name: string; origin: string; syllables: number };

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rnd: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function foldKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/ø/g, "o")
    .replace(/æ/g, "ae")
    .replace(/ð/g, "d")
    .replace(/þ/g, "th")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

export function countSyllables(name: string, origin?: string): number {
  const s = foldKey(name).replace(/[^a-z]/g, "");
  const groups = s.match(/[aeiouy]+/g) ?? [];
  let n = groups.length;
  // stille e op het einde bij Engelse/Franse namen (Jake, Blaise, Clyde)
  if ((origin === "Engels" || origin === "Frans") && n > 1 && /[^aeiouy]e$/.test(s) && !/le$/.test(s)) n--;
  return Math.max(1, n);
}

/** Alle unieke namen, opgeschoond. */
export function allNames(): SeedName[] {
  const seen = new Set<string>();
  const out: SeedName[] = [];
  for (const group of [names1, names2, names3, names4]) {
    for (const [origin, raw] of Object.entries(group)) {
      for (const token of raw.split(/\s+/)) {
        const name = token.trim();
        if (!name || name.includes("?") || name.includes("-")) continue;
        if (name.length < 2) continue;
        const key = foldKey(name);
        if (seen.has(key) || BLOCKLIST.has(key)) continue;
        seen.add(key);
        out.push({ name, origin, syllables: countSyllables(name, origin) });
      }
    }
  }
  return out;
}

/** Interleave proportioneel per herkomst, zodat elk stuk van de lijst een mooie mix is. */
function interleave(items: SeedName[], rnd: () => number): SeedName[] {
  const buckets = new Map<string, SeedName[]>();
  for (const it of items) {
    if (!buckets.has(it.origin)) buckets.set(it.origin, []);
    buckets.get(it.origin)!.push(it);
  }
  const queues = [...buckets.entries()].map(([origin, list]) => ({
    origin,
    list: shuffle(list, rnd),
    total: list.length,
    taken: 0,
  }));
  const out: SeedName[] = [];
  while (out.length < items.length) {
    // kies de herkomst die het verst "achterloopt" t.o.v. haar aandeel (+ beetje ruis)
    let best: (typeof queues)[number] | null = null;
    let bestScore = Infinity;
    for (const q of queues) {
      if (q.taken >= q.total) continue;
      const score = (q.taken + rnd() * 0.9) / q.total;
      if (score < bestScore) {
        bestScore = score;
        best = q;
      }
    }
    out.push(best!.list[best!.taken++]);
  }
  return out;
}

/**
 * De globale volgorde van de namen. Positie / BLOCK_SIZE = blok.
 * Korte namen (1–2 lettergrepen) krijgen voorrang; per blok komen er een paar langere tussen.
 */
export function orderedDeck(): SeedName[] {
  const rnd = mulberry32(20261128);
  const names = allNames();
  const short = interleave(names.filter((n) => n.syllables <= 2), rnd);
  const long = interleave(names.filter((n) => n.syllables > 2), rnd);
  const LONG_PER_BLOCK = 4;
  const out: SeedName[] = [];
  let si = 0;
  let li = 0;
  while (si < short.length || li < long.length) {
    const block: SeedName[] = [];
    for (let k = 0; k < LONG_PER_BLOCK && li < long.length; k++) block.push(long[li++]);
    while (block.length < BLOCK_SIZE && si < short.length) block.push(short[si++]);
    while (block.length < BLOCK_SIZE && li < long.length) block.push(long[li++]);
    out.push(...block);
  }
  return out;
}
