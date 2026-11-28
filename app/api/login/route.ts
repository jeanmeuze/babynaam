import { cookies } from "next/headers";
import { COOKIE, HttpError, checkPassword, handle, sign } from "@/lib/auth.ts";

export async function POST(req: Request) {
  return handle(async () => {
    const { userId, password } = await req.json();
    const id = Number(userId);
    if (id !== 1 && id !== 2) throw new HttpError(400, "Kies wie je bent");
    if (!checkPassword(String(password ?? ""))) throw new HttpError(401, "Verkeerde code");
    const jar = await cookies();
    jar.set(COOKIE, sign(id), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 400,
    });
    return { ok: true };
  });
}
