import { useState, useEffect } from "react";
import type { Artifact } from "../types";
import { apiFetch } from "../api/client";
import AnnotationForm from "./AnnotationForm";

interface ArtifactViewerProps {
  artifactId: string;
  onClose: () => void;
}

export default function ArtifactViewer({ artifactId, onClose }: ArtifactViewerProps) {
  const [artifact, setArtifact] = useState<Artifact | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<Artifact>(`/artifacts/${artifactId}`)
      .then(setArtifact)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [artifactId]);

  if (loading) {
    return <div style={{ padding: 24, color: "var(--text-muted)" }}>Loading artifact...</div>;
  }

  if (!artifact) {
    return <div style={{ padding: 24, color: "var(--error)" }}>Failed to load artifact</div>;
  }

  const fileUrl = `/api/v1/artifacts/${artifactId}/file`;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "12px 16px",
          borderBottom: "1px solid var(--border)",
        }}
      >
        <div>
          <h3 style={{ fontSize: "0.9375rem", fontWeight: 600 }}>{artifact.filename}</h3>
          <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
            {artifact.artifact_type} — {artifact.file_type}
          </span>
        </div>
        <button
          onClick={onClose}
          style={{
            background: "none",
            border: "1px solid var(--border)",
            color: "var(--text)",
            padding: "4px 12px",
            borderRadius: 6,
            cursor: "pointer",
            fontSize: "0.8125rem",
          }}
        >
          Close
        </button>
      </div>

      <div style={{ flex: 1, overflow: "auto", padding: 16 }}>
        {artifact.artifact_type === "pdf" && (
          <iframe
            src={fileUrl}
            style={{
              width: "100%",
              height: "100%",
              minHeight: 600,
              border: "none",
              borderRadius: 8,
              backgroundColor: "white",
            }}
            title={artifact.filename}
          />
        )}

        {artifact.artifact_type === "image" && (
          <div style={{ textAlign: "center" }}>
            <img
              src={fileUrl}
              alt={artifact.filename}
              style={{
                maxWidth: "100%",
                maxHeight: "80vh",
                borderRadius: 8,
                objectFit: "contain",
              }}
            />
          </div>
        )}

        {(artifact.artifact_type === "text" || artifact.artifact_type === "email") && (
          <pre
            style={{
              backgroundColor: "var(--surface)",
              padding: 16,
              borderRadius: 8,
              overflow: "auto",
              fontSize: "0.8125rem",
              lineHeight: 1.6,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {artifact.extracted_text || "No text content available"}
          </pre>
        )}
      </div>

      <AnnotationForm artifactId={artifactId} />
    </div>
  );
}
