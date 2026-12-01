import type { Prisma } from "@/generated/prisma/client";
import { DAY_MS } from "@/lib/activity";
import { AUDIT_DAYS } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { isExpired, readPrivacy } from "@/lib/privacy";
import { cronAuthorized } from "@/lib/request";

const BATCH = 100;

type SavedMemory = { id?: unknown; at?: unknown; pinned?: unknown; fileId?: unknown };

/**
 * Deletes memories past each account's auto-delete period, with their files and search entries. It runs daily, so the
 * promise holds for people who don't open the app. `?at=` sets the time to check, for tests, and needs the same secret.
 */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const at = new URL(req.url).searchParams.get("at");
  const now = at ? new Date(at).getTime() : Date.now();
  if (Number.isNaN(now)) return Response.json({ error: "invalid_request" }, { status: 400 });

  let removed = 0;
  let cursor: string | undefined;
  for (;;) {
    const page = await prisma.workspace.findMany({
      where: { state: { path: ["privacy", "retention"], gt: 0 } },
      orderBy: { userId: "asc" },
      take: BATCH,
      ...(cursor && { cursor: { userId: cursor }, skip: 1 }),
    });

    for (const w of page) {
      const state = w.state as { memories?: SavedMemory[]; privacy?: unknown };
      const memories = Array.isArray(state.memories) ? state.memories : [];
      const { retention } = readPrivacy(state.privacy);
      const expired = memories.filter((m) => isExpired(m, retention, now));
      if (!expired.length) continue;

      const gone = new Set(expired);
      const next = { ...state, memories: memories.filter((m) => !gone.has(m)) } as unknown as Prisma.InputJsonObject;
      const text = (v: unknown): v is string => typeof v === "string";
      // Skips an account that saved in the meantime. The next run picks it up.
      const { count } = await prisma.workspace.updateMany({ where: { userId: w.userId, version: w.version }, data: { state: next, version: { increment: 1 } } });
      if (!count) continue;
      await prisma.$transaction([
        prisma.memoryVector.deleteMany({ where: { userId: w.userId, memoryId: { in: expired.map((m) => m.id).filter(text) } } }),
        prisma.upload.deleteMany({ where: { userId: w.userId, id: { in: expired.map((m) => m.fileId).filter(text) } } }),
        prisma.auditEvent.create({ data: { userId: w.userId, who: "Auto delete", what: `removed ${expired.length} ${expired.length === 1 ? "memory" : "memories"} older than ${retention} days` } }),
      ]);
      removed += expired.length;
    }

    if (page.length < BATCH) break;
    cursor = page[page.length - 1].userId;
  }

  await prisma.auditEvent.deleteMany({ where: { at: { lt: new Date(now - AUDIT_DAYS * DAY_MS) } } });
  return Response.json({ removed });
}
