import { handle, requireUser } from "@/lib/auth.ts";
import { sql } from "@/lib/db.ts";

export const dynamic = "force-dynamic";

// Nieuwe matches die ik nog niet zag (bv. omdat mijn partner als tweede rechts swipete)
export async function GET() {
  return handle(async () => {
    const me = await requireUser();
    const unseen = await sql(
      `select n.id, n.name from swipes a
         join swipes b on b.name_id = a.name_id and b.user_id = $2 and b.liked
         join names n on n.id = a.name_id
        where a.user_id = $1 and a.liked
          and not exists (select 1 from seen_matches sm where sm.user_id = $1 and sm.name_id = n.id)
        order by b.created_at`,
      [me, 3 - me]
    );
    const [{ count }] = await sql(
      `select count(*)::int as count from swipes a
         join swipes b on b.name_id = a.name_id and b.user_id = $2 and b.liked
        where a.user_id = $1 and a.liked`,
      [me, 3 - me]
    );
    return { unseen, matchCount: count };
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const me = await requireUser();
    const { ids } = await req.json();
    const list = (Array.isArray(ids) ? ids : []).map(Number).filter(Number.isInteger);
    if (list.length)
      await sql(
        `insert into seen_matches (user_id, name_id) select $1, unnest($2::int[]) on conflict do nothing`,
        [me, list]
      );
    return { ok: true };
  });
}
