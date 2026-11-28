import { redirect } from "next/navigation";
import { currentUserId, getCouple } from "@/lib/auth.ts";
import Shell from "@/components/Shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const id = await currentUserId();
  if (!id) redirect("/login");
  const couple = await getCouple(id);
  return <Shell couple={couple}>{children}</Shell>;
}
