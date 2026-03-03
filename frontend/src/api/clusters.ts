import { apiFetch } from "./client";
import type { Cluster } from "../types";

export function listClusters(): Promise<Cluster[]> {
  return apiFetch("/clusters");
}

export function getTimeline(): Promise<unknown[]> {
  return apiFetch("/clusters/timeline");
}
