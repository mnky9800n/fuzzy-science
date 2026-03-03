import { apiFetch } from "./client";

export function triggerEmbed(): Promise<{ task_id: string; status: string }> {
  return apiFetch("/processing/embed", { method: "POST" });
}

export function triggerCluster(): Promise<{ task_id: string; status: string }> {
  return apiFetch("/processing/cluster", { method: "POST" });
}

export function getTaskStatus(taskId: string): Promise<{ task_id: string; status: string; result?: unknown }> {
  return apiFetch(`/processing/status/${taskId}`);
}
