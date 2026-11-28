import { handle, requireUser } from "@/lib/auth.ts";
import { sql } from "@/lib/db.ts";
import { getDisabledOrigins } from "@/lib/settings.ts";

export const dynamic = "force-dynamic";

// Volgende kaarten voor deze persoon.
// - Namen die de partner zelf toevoegde komen eerst (ook als die herkomst uit staat).
// - Daarna per blok van 30 (zelfde namen voor beiden), binnen het blok een eigen volgorde per persoon.
// - Uitgeschakelde herkomsten (gedeelde instelling) worden overgeslagen.
export async function GET(req: Request) {
  return handle(async () => {
    const me = await requireUser();
    const url = new URL(req.url);
    const exclude = (url.searchParams.get("exclude") ?? "")
      .split(",")
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0);
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 20) || 20, 50);
    const disabled = await getDisabledOrigins();
    const pushed = `(n.pushed_by is not null and n.pushed_by <> $1)`;
    const visible = `not exists (select 1 from swipes s where s.user_id = $1 and s.name_id = n.id)
          and (${pushed} or not (n.origin = any($2::text[])))`;
    const cards = await sql(
      `select n.id, n.name, n.origin, ${pushed} as suggested
         from names n
        where ${visible}
          and not (n.id = any($3::int[]))
        order by case when ${pushed} then 0 else 1 end,
                 case when ${pushed} then n.id else n.position / 30 end,
                 md5(n.id::text || ':' || $1::text)
        limit $4`,
      [me, disabled, exclude, limit]
    );
    const [{ remaining }] = await sql(
      `select count(*)::int as remaining from names n where ${visible}`,
      [me, disabled]
    );
    return { cards, remaining };
  });
}
