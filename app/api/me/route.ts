import { getCouple, handle, requireUser } from "@/lib/auth.ts";
import { sql } from "@/lib/db.ts";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const me = await requireUser();
    const couple = await getCouple(me);
    const [stats] = await sql(
      `select (select count(*) from names)::int as total,
              (select count(*) from swipes where user_id = $1)::int as swiped`,
      [me]
    );
    return { ...couple, stats };
  });
}
