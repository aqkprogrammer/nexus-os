import { DAY_MS } from "./activity";
import { PERMISSIONS, SEED_PERMISSIONS, type AgentId, type Permission } from "./data";

export interface Privacy {
  /** Which memories may be included in AI requests. */
  aiMemories: "all" | "pinned" | "none";
  /** Whether Google Calendar events and email subjects may be included in AI requests. */
  aiGoogle: boolean;
  /** Days an unpinned memory is kept. 0 keeps them until they're deleted by hand. */
  retention: 0 | 30 | 90 | 365;
}

export const DEFAULT_PRIVACY: Privacy = { aiMemories: "all", aiGoogle: false, retention: 0 };

export interface AiPolicy extends Privacy {
  privateMode: boolean;
  agentsOnline: boolean;
  permissions: Record<AgentId, Permission[]>;
}

/** Saved privacy settings, with anything missing or no longer offered replaced by the default. */
export function readPrivacy(saved: unknown): Privacy {
  const p = (saved ?? {}) as Partial<Privacy>;
  return {
    aiMemories: p.aiMemories === "pinned" || p.aiMemories === "none" ? p.aiMemories : "all",
    aiGoogle: p.aiGoogle === true,
    retention: p.retention === 30 || p.retention === 90 || p.retention === 365 ? p.retention : 0,
  };
}

export function readPermissions(saved: unknown): Record<AgentId, Permission[]> {
  const given = (saved ?? {}) as Partial<Record<AgentId, unknown>>;
  return Object.fromEntries(
    (Object.keys(SEED_PERMISSIONS) as AgentId[]).map((id) => {
      const list = given[id];
      return [id, Array.isArray(list) ? PERMISSIONS.filter((p) => list.includes(p)) : SEED_PERMISSIONS[id]];
    }),
  ) as Record<AgentId, Permission[]>;
}

/** What a workspace allows AI to see and do. The browser and the server both read it from the same saved state. */
export function aiPolicy(state: unknown): AiPolicy {
  const s = (state ?? {}) as { privacy?: unknown; permissions?: unknown; privateMode?: unknown; online?: unknown };
  return { ...readPrivacy(s.privacy), permissions: readPermissions(s.permissions), privateMode: s.privateMode === true, agentsOnline: s.online !== false };
}

export const allowedMemories = <T extends { pinned?: unknown }>(memories: T[], policy: Pick<Privacy, "aiMemories">) =>
  policy.aiMemories === "none" ? [] : policy.aiMemories === "pinned" ? memories.filter((m) => m.pinned) : memories;

type Context = Record<string, unknown>;

const list = (v: unknown) => (Array.isArray(v) ? (v as Context[]) : []);

/** Removes everything the policy doesn't allow. An agent without read access gets no workspace data at all. */
export function limitContext(context: Context, policy: AiPolicy, agent?: AgentId): Context {
  if (agent && !policy.permissions[agent].includes("read")) return { user: context.user, now: context.now };
  const { googleCalendarToday, unreadEmail, ...own } = context;
  return {
    ...own,
    memories: allowedMemories(list(context.memories), policy),
    ...(policy.aiGoogle && { googleCalendarToday, unreadEmail }),
  };
}

/** A plain-language account of what a request included, for the audit log. */
export function describeContext(context: Context) {
  const named: [string, string, string][] = [
    ["priorities", "task", "tasks"],
    ["calendar", "event", "events"],
    ["goals", "goal", "goals"],
    ["ideas", "idea", "ideas"],
    ["routines", "routine", "routines"],
    ["actionsAwaitingApproval", "pending action", "pending actions"],
    ["memories", "memory", "memories"],
    ["relatedMemories", "related memory", "related memories"],
    ["googleCalendarToday", "Google event", "Google events"],
    ["unreadEmail", "email subject", "email subjects"],
  ];
  const parts = named.flatMap(([key, one, many]) => {
    const n = list(context[key]).length;
    return n ? [`${n} ${n === 1 ? one : many}`] : [];
  });
  return parts.length ? parts.join(", ") : "no workspace data";
}

/** Whether auto delete should remove this memory. The sample's memories have no date, so they're never removed. */
export const isExpired = (m: { at?: unknown; pinned?: unknown }, retention: number, now = Date.now()) =>
  retention > 0 && !m.pinned && typeof m.at === "number" && now - m.at > retention * DAY_MS;
