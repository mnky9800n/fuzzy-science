import { apiFetch } from "./client";
import type { Artifact } from "../types";

export function listArtifacts(): Promise<Artifact[]> {
  return apiFetch("/artifacts");
}

export async function uploadArtifact(file: File): Promise<Artifact> {
  const formData = new FormData();
  formData.append("file", file);

  // Pass filesystem modified time if available
  if (file.lastModified) {
    const modifiedDate = new Date(file.lastModified).toISOString();
    formData.append("file_modified_at", modifiedDate);
  }

  const res = await fetch("/api/v1/artifacts/upload", {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Upload error: ${res.status} - ${text}`);
  }
  return res.json();
}

export function ingestPath(path: string): Promise<{ total_found: number; ingested: number; skipped: number }> {
  return apiFetch("/artifacts/ingest-path", {
    method: "POST",
    body: JSON.stringify({ path }),
  });
}

export async function deleteArtifact(id: string): Promise<void> {
  const res = await fetch(`/api/v1/artifacts/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`Delete error: ${res.status}`);
}
