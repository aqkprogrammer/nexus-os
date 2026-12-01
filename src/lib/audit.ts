import { prisma } from "./db";

export const AUDIT_DAYS = 365;

/** Records that something used the account's data. Awaited before the data is used, so nothing goes unrecorded. */
export async function audit(userId: string, who: string, what: string) {
  await prisma.auditEvent.create({ data: { userId, who, what: what.slice(0, 500) } });
}
