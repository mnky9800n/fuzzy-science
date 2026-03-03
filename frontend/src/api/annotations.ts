import { apiFetch } from "./client";
import type { Annotation } from "../types";

export function listAnnotations(artifactId: string): Promise<Annotation[]> {
  return apiFetch(`/artifacts/${artifactId}/annotations`);
}

export async function createAnnotation(
  artifactId: string,
  data: { tag?: string; comment?: string }
): Promise<Annotation> {
  return apiFetch(`/artifacts/${artifactId}/annotations`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}
