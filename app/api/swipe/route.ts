import { HttpError, handle, requireUser } from "@/lib/auth.ts";
import { sql } from "@/lib/db.ts";

export async function POST(req: Request) {
  return handle(async () => {
    const me = await requireUser();
    const partner = 3 - me;
    const { nameId, liked } = await req.json();
    const id = Number(nameId);
    if (!Number.isInteger(id)) throw new HttpError(400, "Ongeldige naam");
    await sql(
      `insert into swipes (user_id, name_id, liked) values ($1, $2, $3)
       on conflict (user_id, name_id) do update set liked = excluded.liked, created_at = now()`,
      [me, id, !!liked]
    );
    if (!liked) return { match: false };
    const rows = await sql(
      `select n.id, n.name from swipes s join names n on n.id = s.name_id
        where s.user_id = $1 and s.name_id = $2 and s.liked`,
      [partner, id]
    );
    if (!rows.length) return { match: false };
    // ik zie de match nu meteen, dus als gezien markeren
    await sql(`insert into seen_matches (user_id, name_id) values ($1, $2) on conflict do nothing`, [me, id]);
    return { match: true, name: rows[0] };
  });
}
