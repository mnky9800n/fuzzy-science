import { apiFetch } from "./client";
import type { Artifact } from "../types";

export function listArtifacts(): Promise<Artifact[]> {
  return apiFetch("/artifacts");
}

export async function uploadArtifact(file: File): Promise<Artifact> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/v1/artifacts/upload", { method: "POST", body: formData });
  if (!res.ok) throw new Error(`Upload error: ${res.status}`);
  return res.json();
}
