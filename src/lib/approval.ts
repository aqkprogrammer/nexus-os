import { agentById, type ActionItem } from "./data";

/** Exactly what pressing Approve will do, so it's never a surprise. */
export function approvalEffect(item: ActionItem, canWrite: boolean) {
  if (item.result === undefined) return "This is a preview. Approving only records your decision.";
  if (!canWrite) return `${agentById(item.agent).name} isn't allowed to change your workspace, so approving only records your decision. You can copy the work.`;
  const n = item.tasks?.length ?? 0;
  const tasks = n ? `adds ${n} ${n === 1 ? "task" : "tasks"} to Today and ` : "";
  return `Approving ${tasks}saves this to AI Brain. Nothing is sent to anyone.`;
}
