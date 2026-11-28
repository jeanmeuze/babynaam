import { allNames, orderedDeck } from "../lib/names.ts";
const all = allNames();
const by: Record<string, number> = {};
for (const n of all) by[n.origin] = (by[n.origin] ?? 0) + 1;
console.log("totaal", all.length, by);
console.log("kort", all.filter(n => n.syllables <= 2).length, "lang", all.filter(n => n.syllables > 2).length);
const d = orderedDeck();
console.log(d.slice(0, 30).map(n => n.name).join(", "));
console.log(d.slice(1500, 1530).map(n => n.name).join(", "));
