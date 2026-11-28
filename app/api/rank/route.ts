import { HttpError, handle, requireUser } from "@/lib/auth.ts";
import { sql } from "@/lib/db.ts";

export async function POST(req: Request) {
  return handle(async () => {
    const me = await requireUser();
    const { order } = await req.json();
    if (!Array.isArray(order)) throw new HttpError(400, "Ongeldige volgorde");
    const ids = order.map(Number).filter(Number.isInteger);
    await sql(`delete from rankings where user_id = $1`, [me]);
    if (ids.length)
      await sql(
        `insert into rankings (user_id, name_id, rank)
         select $1, t.id, t.ord from unnest($2::int[]) with ordinality as t(id, ord)
         on conflict do nothing`,
        [me, ids]
      );
    return { ok: true };
  });
}
