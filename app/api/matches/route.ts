import { HttpError, handle, requireUser } from "@/lib/auth.ts";
import { sql } from "@/lib/db.ts";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const me = await requireUser();
    const partner = 3 - me;
    const rows = await sql(
      `select n.id, n.name, n.origin, n.added_by,
              rm.rank as my_rank, rp.rank as partner_rank,
              greatest(a.created_at, b.created_at) as matched_at,
              (sm.name_id is null) as unseen
         from swipes a
         join swipes b on b.name_id = a.name_id and b.user_id = $2 and b.liked
         join names n on n.id = a.name_id
         left join rankings rm on rm.user_id = $1 and rm.name_id = n.id
         left join rankings rp on rp.user_id = $2 and rp.name_id = n.id
         left join seen_matches sm on sm.user_id = $1 and sm.name_id = n.id
        where a.user_id = $1 and a.liked
        order by matched_at`,
      [me, partner]
    );
    // volgorde per persoon: gerangschikte eerst, daarna nieuwe matches op tijd
    const orderFor = (key: "my_rank" | "partner_rank") =>
      [...rows]
        .sort((x, y) => {
          const a = x[key] ?? Number.MAX_SAFE_INTEGER;
          const b = y[key] ?? Number.MAX_SAFE_INTEGER;
          return a - b || +new Date(x.matched_at) - +new Date(y.matched_at);
        })
        .map((r) => r.id as number);
    const mine = orderFor("my_rank");
    const theirs = orderFor("partner_rank");
    const matches = rows.map((r) => ({
      id: r.id,
      name: r.name,
      origin: r.origin,
      addedBy: r.added_by,
      unseen: r.unseen,
      myPos: mine.indexOf(r.id) + 1,
      partnerPos: theirs.indexOf(r.id) + 1,
    }));
    return { matches, mine, theirs };
  });
}

// Match verwijderen: ik zet mijn stem op "nee"
export async function DELETE(req: Request) {
  return handle(async () => {
    const me = await requireUser();
    const { nameId } = await req.json();
    const id = Number(nameId);
    if (!Number.isInteger(id)) throw new HttpError(400, "Ongeldige naam");
    await sql(`update swipes set liked = false where user_id = $1 and name_id = $2`, [me, id]);
    await sql(`delete from rankings where name_id = $1`, [id]);
    return { ok: true };
  });
}
