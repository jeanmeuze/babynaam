import { handle, requireUser } from "@/lib/auth.ts";
import { sql } from "@/lib/db.ts";

// Laatste swipe ongedaan maken (niet voor namen die je zelf toevoegde)
export async function POST() {
  return handle(async () => {
    const me = await requireUser();
    const last = await sql(
      `select s.name_id from swipes s join names n on n.id = s.name_id
        where s.user_id = $1 and (n.pushed_by is distinct from $1)
        order by s.created_at desc limit 1`,
      [me]
    );
    if (!last.length) return { card: null };
    const id = last[0].name_id;
    await sql(`delete from swipes where user_id = $1 and name_id = $2`, [me, id]);
    await sql(`delete from seen_matches where user_id = $1 and name_id = $2`, [me, id]);
    const [card] = await sql(
      `select id, name, origin, (pushed_by is not null and pushed_by <> $1) as suggested from names where id = $2`,
      [me, id]
    );
    return { card };
  });
}
