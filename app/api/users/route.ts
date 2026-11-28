import { HttpError, handle, requireUser } from "@/lib/auth.ts";
import { sql } from "@/lib/db.ts";

export const dynamic = "force-dynamic";

// Publiek: namen van beide personen (voor het loginscherm)
export async function GET() {
  return handle(async () => ({ users: await sql(`select id, name from users order by id`) }));
}

// Eigen naam aanpassen
export async function PATCH(req: Request) {
  return handle(async () => {
    const me = await requireUser();
    const { name } = await req.json();
    const clean = String(name ?? "").trim().slice(0, 30);
    if (!clean) throw new HttpError(400, "Naam mag niet leeg zijn");
    await sql(`update users set name = $2 where id = $1`, [me, clean]);
    return { ok: true };
  });
}
