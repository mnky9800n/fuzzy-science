import { apiFetch } from "./client";
import type { Cluster, TimelineCluster, ClusterDetail } from "../types";

export function listClusters(): Promise<Cluster[]> {
  return apiFetch("/clusters");
}

export function getTimeline(): Promise<TimelineCluster[]> {
  return apiFetch("/clusters/timeline");
}

export function getClusterDetail(id: string): Promise<ClusterDetail> {
  return apiFetch(`/clusters/${id}`);
}
