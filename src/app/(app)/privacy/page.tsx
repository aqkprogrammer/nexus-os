"use client";

import { motion } from "motion/react";
import { CalendarDays, Download, Eye, Lock, Trash2, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Btn, Card, Modal, Page, Toggle } from "@/components/ui";
import { AGENTS, AUDIT_LOG, PERMISSIONS } from "@/lib/data";
import { isExpired, type Privacy } from "@/lib/privacy";
import { useStore } from "@/lib/store";
import { cn, timeAgo } from "@/lib/utils";
import { saveWorkspace } from "@/lib/workspace-sync";

const PERMISSION_HELP = { read: "Give it your workspace data with a task", write: "Let its approved work save to AI Brain and add tasks" };

interface LogEntry {
  who: string;
  what: string;
  at: string | number;
}

function Control({ icon: Icon, color, title, note, children }: { icon: LucideIcon; color: string; title: string; note: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Icon className={cn("size-5 shrink-0", color)} strokeWidth={1.7} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm">{title}</span>
        <span className="block text-xs text-fg-3">{note}</span>
      </span>
      {children}
    </li>
  );
}

export default function PrivacyPage() {
  const privacy = useStore((s) => s.privacy);
  const setPrivacy = useStore((s) => s.setPrivacy);
  const permissions = useStore((s) => s.permissions);
  const togglePermission = useStore((s) => s.togglePermission);
  const eraseMemories = useStore((s) => s.eraseMemories);
  const privateMode = useStore((s) => s.privateMode);
  const setPill = useStore((s) => s.setPill);
  const memories = useStore((s) => s.memories.length);
  const pruneMemories = useStore((s) => s.pruneMemories);
  const toast = useStore((s) => s.toast);
  const [confirming, setConfirming] = useState(false);

  const account = useStore((s) => s.account);
  const [pendingRetention, setPendingRetention] = useState<{ days: Privacy["retention"]; count: number } | null>(null);

  // The demo keeps its invented log. An account's log is what the server recorded.
  const [log, setLog] = useState<LogEntry[] | null>(null);
  useEffect(() => {
    if (!account) return setLog(AUDIT_LOG);
    let active = true;
    fetch("/api/audit", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ events: LogEntry[] }>) : Promise.reject(new Error("Audit request failed"))))
      .then(({ events }) => active && setLog(events))
      .catch(() => active && setLog([]));
    return () => {
      active = false;
    };
  }, [account]);

  /** Privacy changes are saved at once rather than with the next batch, so the server enforces them straight away. */
  const saveNow = () => {
    if (account) void saveWorkspace();
  };

  const setRetention = (days: Privacy["retention"]) => {
    setPrivacy({ retention: days });
    pruneMemories();
    saveNow();
  };

  const chooseRetention = (days: Privacy["retention"]) => {
    const count = useStore.getState().memories.filter((m) => isExpired(m, days)).length;
    if (count) setPendingRetention({ days, count });
    else setRetention(days);
  };

  const exportData = () => {
    // A signed-in account downloads everything stored on the server, not just this page's copy.
    if (account) {
      window.location.assign("/api/account/export");
      return;
    }
    const { memories: m, goals, ideas, priorities, events, habits, workflows, permissions: p, privacy: pv } = useStore.getState();
    const blob = new Blob([JSON.stringify({ memories: m, goals, ideas, priorities, events, habits, workflows, permissions: p, privacy: pv }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nexus-os-export.json";
    a.click();
    URL.revokeObjectURL(url);
    toast("Your data export is ready");
  };

  return (
    <Page title="Privacy Vault" subtitle="Your Life. Your Data. Your Rules.">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-3">
          <Card title="Vault Controls">
            <ul className="divide-y divide-line/50">
              <Control icon={Eye} color="text-nx-lilac" title="Private Mode" note="Nothing is sent to AI. Chat, agents, goal plans, search and capture use built-in rules instead.">
                <Toggle
                  on={privateMode}
                  label="Private Mode"
                  onChange={(v) => {
                    setPill("privateMode", v);
                    saveNow();
                  }}
                />
              </Control>
              <Control icon={Lock} color="text-nx-green" title="Memories AI can use" note="The only memories included in AI requests and AI search.">
                <select
                  aria-label="Memories AI can use"
                  value={privacy.aiMemories}
                  onChange={(e) => {
                    setPrivacy({ aiMemories: e.target.value as Privacy["aiMemories"] });
                    saveNow();
                  }}
                  className="nx-input !w-36 !py-1.5"
                >
                  <option value="all">All memories</option>
                  <option value="pinned">Pinned only</option>
                  <option value="none">None</option>
                </select>
              </Control>
              <Control icon={CalendarDays} color="text-[#c084fc]" title="Google data in AI" note="Include Google Calendar events and unread email subjects in AI requests.">
                <Toggle
                  on={privacy.aiGoogle}
                  label="Google data in AI"
                  onChange={(v) => {
                    setPrivacy({ aiGoogle: v });
                    saveNow();
                  }}
                />
              </Control>
              <Control icon={Trash2} color="text-nx-rose" title="Auto delete" note="Permanently delete unpinned memories, and their files, after this long.">
                <select aria-label="Auto delete period" value={privacy.retention} onChange={(e) => chooseRetention(Number(e.target.value) as Privacy["retention"])} className="nx-input !w-36 !py-1.5">
                  <option value={0}>Never</option>
                  <option value={30}>30 days</option>
                  <option value={90}>90 days</option>
                  <option value={365}>1 year</option>
                </select>
              </Control>
            </ul>
          </Card>

          <Card title="Agent Permissions" subtitle="Read gives an agent your data. Write lets its approved work save. No agent can send or spend." delay={0.08}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[30rem] text-sm">
                <thead>
                  <tr className="text-left text-xs text-fg-3">
                    <th className="py-1.5 font-medium">Agent</th>
                    {PERMISSIONS.map((p) => (
                      <th key={p} className="px-2 py-1.5 text-center font-medium capitalize" title={PERMISSION_HELP[p]}>
                        {p}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {AGENTS.map((a) => (
                    <tr key={a.id} className="border-t border-line/40">
                      <th className="py-1.5 text-left font-normal">
                        <span className="flex items-center gap-2">
                          <a.icon className="size-4.5" style={{ color: a.color }} strokeWidth={1.7} />
                          {a.name}
                        </span>
                      </th>
                      {PERMISSIONS.map((p) => {
                        const on = permissions[a.id].includes(p);
                        return (
                          <td key={p} className="px-2 py-1.5 text-center">
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.8 }}
                              role="checkbox"
                              aria-checked={on}
                              aria-label={`${a.name} can ${p}`}
                              onClick={() => {
                                togglePermission(a.id, p);
                                saveNow();
                              }}
                              className={cn("mx-auto block size-5 cursor-pointer rounded-md border transition-colors", on ? "border-nx-lilac bg-gradient-to-b from-[#9d6bff] to-[#6d3fe0]" : "border-line bg-white/4 hover:border-nx-lilac")}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="space-y-3">
          <Card title="Audit Log" subtitle="Every AI request, export and automatic deletion." delay={0.12}>
            <ol className="space-y-2.5">
              {(log ?? []).map((l, i) => (
                <li key={i} className="flex gap-2.5 text-[0.8125rem]">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-nx-violet" />
                  <span className="min-w-0 flex-1">
                    <span className="text-fg">{l.who}</span> <span className="text-fg-2">{l.what}</span>
                    <span className="block text-[0.6875rem] text-fg-3" suppressHydrationWarning>
                      {timeAgo(l.at)}
                    </span>
                  </span>
                </li>
              ))}
              {log?.length === 0 && <li className="text-[0.8125rem] text-fg-3">No AI request has used your data yet.</li>}
            </ol>
          </Card>

          <Card title="Your Data" subtitle={`${memories} memories stored`} delay={0.16}>
            <div className="space-y-2">
              <Btn tone="ghost" className="w-full" onClick={exportData}>
                <Download className="size-4" /> Export everything
              </Btn>
              <Btn tone="rose" className="w-full" disabled={memories === 0} onClick={() => setConfirming(true)}>
                <Trash2 className="size-4" /> Erase all memories
              </Btn>
            </div>
          </Card>
        </div>
      </div>

      <Modal open={confirming} onClose={() => setConfirming(false)} title="Erase all memories?" subtitle={`This removes ${memories} memories from your AI Brain. You'll have a few seconds to undo it.`}>
        <div className="mt-5 flex justify-end gap-2">
          <Btn tone="ghost" onClick={() => setConfirming(false)}>
            Keep memories
          </Btn>
          <Btn
            tone="rose"
            onClick={() => {
              eraseMemories();
              setConfirming(false);
            }}
          >
            Erase memories
          </Btn>
        </div>
      </Modal>

      <Modal
        open={!!pendingRetention}
        onClose={() => setPendingRetention(null)}
        title="Delete older memories now?"
        subtitle={pendingRetention ? `${pendingRetention.count} unpinned ${pendingRetention.count === 1 ? "memory is" : "memories are"} older than ${pendingRetention.days} days and will be deleted now. It can't be undone.` : undefined}
      >
        <div className="mt-5 flex justify-end gap-2">
          <Btn tone="ghost" onClick={() => setPendingRetention(null)}>
            Cancel
          </Btn>
          <Btn
            tone="rose"
            onClick={() => {
              if (pendingRetention) setRetention(pendingRetention.days);
              setPendingRetention(null);
            }}
          >
            Delete and turn on
          </Btn>
        </div>
      </Modal>
    </Page>
  );
}
