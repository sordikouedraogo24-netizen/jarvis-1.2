import type { Workflow } from "../brain/workflow";
import { recoveryFacts } from "../brain/recovery";

export type TaskDisplayState =
  "queued" | "running" | "needs_you" | "completed" | "partial" | "failed" | "cancelled";
export const TASK_LABELS: Record<TaskDisplayState, string> = {
  queued: "Queued",
  running: "Running",
  needs_you: "Besoin de toi",
  completed: "Completed",
  partial: "Partiellement terminé",
  failed: "Failed",
  cancelled: "Cancelled",
};

export function taskDisplayState(task: {
  status?: string;
  displayState?: TaskDisplayState;
}): TaskDisplayState {
  if (task.displayState) return task.displayState;
  const state = task.status ?? "";
  if (["queued", "accepted"].includes(state)) return "queued";
  if (["succeeded", "done", "completed"].includes(state)) return "completed";
  if (["partial", "partially_completed"].includes(state)) return "partial";
  if (["failed"].includes(state)) return "failed";
  if (["cancelled", "stopped"].includes(state)) return "cancelled";
  if (
    [
      "needs_you",
      "suspended",
      "recovering",
      "blocked",
      "unverified",
      "waiting_for_unlock",
      "waiting_for_approval",
    ].includes(state)
  )
    return "needs_you";
  return ["planning", "policy_check", "executing", "verifying", "running", "cancelling"].includes(
    state,
  )
    ? "running"
    : "needs_you";
}

export function workflowTask(run: Workflow) {
  const { completed, uncertain } = recoveryFacts(run);
  const remaining = [
    ...new Set([
      ...(run.completion?.remaining ?? []),
      ...run.results.filter((r) => !r.ok).map((r) => r.summary),
      ...(run.pending
        ? [run.pending.effect === false ? "A read was interrupted; check saved work before continuing."
          : "Vérifie l’action enregistrée sur l’appareil qui l’a exécutée avant une autre tentative."]
        : []),
    ]),
  ];
  let status: string = run.state;
  if (run.state === "running") status = run.cancelRequested ? "cancelling" : "running";
  else if (run.pending) status = "suspended";
  else if (run.outcome === "cancelled") status = "cancelled";
  else if (run.state === "succeeded") status = "succeeded";
  else if (completed.length && (remaining.length || run.outcome === "partial")) status = "partial";
  else if (run.outcome === "failed") status = "failed";
  else status = "suspended";
  const delegated = run.plan.includes("pc_task");
  return {
    id: `workflow:${run.id}`,
    workflowId: run.id,
    source: "workflow",
    kind: "workflow",
    goal: run.objective,
    status,
    state: status,
    updatedAt: run.updated,
    deviceLabel: delegated ? "Ce téléphone · étapes Windows" : "Sur ce téléphone",
    completed,
    uncertain,
    hasWork: run.plan.length > 0 || !!run.pending,
    canCheck: run.state === "suspended",
    remaining,
    items: run.results.map((r) => ({
      kind: "step",
      line: r.summary,
      ok: r.ok,
      receiptKey: r.result_id,
    })),
    summary: run.reason || run.completion?.completed.join("; ") || "",
    recoveryInfo:
      status === "suspended" || status === "partial"
        ? "Relis les résultats enregistrés et vérifie les actions en attente. Aucune étape n’est répétée automatiquement."
        : "",
    metrics: run.metrics,
  };
}
