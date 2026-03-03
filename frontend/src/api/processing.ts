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

export async function waitForTask(taskId: string): Promise<{ status: string; result?: unknown }> {
  while (true) {
    const status = await getTaskStatus(taskId);
    if (status.status === "SUCCESS" || status.status === "FAILURE") {
      return status;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
}
