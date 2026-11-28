import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";
import { sql } from "./db.ts";

export const COOKIE = "bn_session";

function secret() {
  return "babynaam:" + (process.env.APP_PASSWORD || "dev");
}

export function sign(userId: number) {
  const sig = createHmac("sha256", secret()).update(String(userId)).digest("base64url");
  return `${userId}.${sig}`;
}

export function verify(token: string | undefined): number | null {
  if (!token) return null;
  const [id, sig] = token.split(".");
  const userId = Number(id);
  if (userId !== 1 && userId !== 2) return null;
  const expected = sign(userId).split(".")[1];
  const a = Buffer.from(sig ?? "");
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return userId;
}

export function checkPassword(input: string) {
  const pw = process.env.APP_PASSWORD;
  if (!pw) {
    // lokaal mag het zonder code; online verplicht
    if (process.env.NODE_ENV === "production") throw new HttpError(500, "Stel eerst APP_PASSWORD in op Vercel");
    return true;
  }
  return input.trim().toLowerCase() === pw.trim().toLowerCase();
}

export async function currentUserId(): Promise<number | null> {
  const jar = await cookies();
  return verify(jar.get(COOKIE)?.value);
}

export type Couple = { me: { id: number; name: string }; partner: { id: number; name: string } };

export async function getCouple(userId: number): Promise<Couple> {
  const rows = await sql<{ id: number; name: string }>(`select id, name from users order by id`);
  const me = rows.find((r) => r.id === userId)!;
  const partner = rows.find((r) => r.id !== userId)!;
  return { me, partner };
}

export class HttpError extends Error {
  constructor(public status: number, msg: string) {
    super(msg);
  }
}

export async function requireUser(): Promise<number> {
  const id = await currentUserId();
  if (!id) throw new HttpError(401, "Niet ingelogd");
  return id;
}

export function handle(fn: () => Promise<unknown>) {
  return fn()
    .then((data) => Response.json(data))
    .catch((e) => {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      console.error(e);
      return Response.json({ error: "Er ging iets mis" }, { status: 500 });
    });
}
