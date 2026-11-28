import { sql } from "./db.ts";

/** Uitgeschakelde herkomsten — gedeeld voor het koppel, zodat de blokken van 30 gelijk blijven. */
export async function getDisabledOrigins(): Promise<string[]> {
  const rows = await sql(`select value from meta where key = 'disabled_origins'`);
  try {
    const v = JSON.parse(rows[0]?.value ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string" && x !== "Eigen") : [];
  } catch {
    return [];
  }
}

export async function setDisabledOrigins(list: string[]) {
  await sql(
    `insert into meta (key, value) values ('disabled_origins', $1)
     on conflict (key) do update set value = excluded.value`,
    [JSON.stringify(list.filter((x) => x !== "Eigen"))]
  );
}
