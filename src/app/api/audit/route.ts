import { currentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const SHOWN = 30;

/** The account's most recent AI requests and exports, newest first. */
export async function GET(req: Request) {
  const user = await currentUser(req);
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const events = await prisma.auditEvent.findMany({ where: { userId: user.id }, orderBy: { at: "desc" }, take: SHOWN, select: { id: true, who: true, what: true, at: true } });
  return Response.json({ events: events.map((e) => ({ ...e, at: e.at.getTime() })) }, { headers: { "Cache-Control": "no-store" } });
}
