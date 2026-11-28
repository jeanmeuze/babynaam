import { HttpError, handle, requireUser } from "@/lib/auth.ts";
import { sql } from "@/lib/db.ts";
import { ORIGINS } from "@/lib/origins.ts";
import { getDisabledOrigins, setDisabledOrigins } from "@/lib/settings.ts";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const me = await requireUser();
    const disabled = await getDisabledOrigins();
    const rows = await sql(
      `select n.origin, count(*)::int as total,
              count(*) filter (where not exists (select 1 from swipes s where s.user_id = $1 and s.name_id = n.id))::int as unseen
         from names n where n.origin <> 'Eigen' group by n.origin`,
      [me]
    );
    const order = Object.keys(ORIGINS);
    const origins = rows
      .map((r) => ({ key: r.origin, label: ORIGINS[r.origin] ?? r.origin, total: r.total, unseen: r.unseen, enabled: !disabled.includes(r.origin) }))
      .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    return { origins };
  });
}

export async function PUT(req: Request) {
  return handle(async () => {
    await requireUser();
    const { disabled } = await req.json();
    if (!Array.isArray(disabled)) throw new HttpError(400, "Ongeldige instelling");
    const valid = new Set((await sql(`select distinct origin from names`)).map((r) => r.origin));
    const list = disabled.map(String).filter((o) => valid.has(o));
    if (list.length >= valid.size - (valid.has("Eigen") ? 1 : 0)) throw new HttpError(400, "Laat minstens één herkomst aan");
    await setDisabledOrigins(list);
    return { ok: true };
  });
}
