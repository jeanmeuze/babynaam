import { HttpError, handle, requireUser } from "@/lib/auth.ts";
import { sql } from "@/lib/db.ts";
import { countSyllables } from "@/lib/names.ts";

export const dynamic = "force-dynamic";

// Namen die ik zelf toevoegde / voorstelde
export async function GET() {
  return handle(async () => {
    const me = await requireUser();
    const names = await sql(
      `select n.id, n.name,
              (select liked from swipes s where s.user_id = $2 and s.name_id = n.id) as partner_liked
         from names n where n.pushed_by = $1 order by n.created_at desc, n.id desc`,
      [me, 3 - me]
    );
    return { names };
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const me = await requireUser();
    const partner = 3 - me;
    const body = await req.json();
    let name = String(body.name ?? "").trim().replace(/\s+/g, " ");
    name = name.replace(/\s+maes$/i, "").trim();
    if (!name || name.length > 40 || !/^[\p{L}][\p{L}' -]*$/u.test(name)) throw new HttpError(400, "Geef een geldige voornaam");
    name = name.charAt(0).toUpperCase() + name.slice(1);

    const existing = await sql(`select id, name from names where lower(name) = lower($1)`, [name]);
    let id: number;
    if (existing.length) {
      id = existing[0].id;
      name = existing[0].name;
      await sql(`update names set pushed_by = coalesce(pushed_by, $2) where id = $1`, [id, me]);
    } else {
      const [row] = await sql(
        `insert into names (name, origin, syllables, position, added_by, pushed_by)
         values ($1, 'Eigen', $2, -1, $3, $3) returning id`,
        [name, countSyllables(name), me]
      );
      id = row.id;
    }
    // ik zeg automatisch ja
    await sql(
      `insert into swipes (user_id, name_id, liked) values ($1, $2, true)
       on conflict (user_id, name_id) do update set liked = true, created_at = now()`,
      [me, id]
    );
    // partner had al ja? → meteen match. Partner had nee? → komt opnieuw in de lijst.
    const [p] = await sql(`select liked from swipes where user_id = $1 and name_id = $2`, [partner, id]);
    if (p && !p.liked) await sql(`delete from swipes where user_id = $1 and name_id = $2`, [partner, id]);
    const match = !!p?.liked;
    if (match) await sql(`insert into seen_matches (user_id, name_id) values ($1, $2) on conflict do nothing`, [me, id]);
    return { id, name, match, existed: existing.length > 0 };
  });
}
