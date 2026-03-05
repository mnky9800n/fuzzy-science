import type { Artifact, EmbeddingStatus } from "../types";

interface ArtifactCardProps {
  artifact: Artifact;
  onClick?: (id: string) => void;
  onDelete?: (id: string) => void;
  compact?: boolean;
}

const EMBEDDING_STATUS_COLOR: Record<EmbeddingStatus, string> = {
  embedded: "#22c55e",
  outdated: "#f59e0b",
  pending: "#ef4444",
};

const EMBEDDING_STATUS_LABEL: Record<EmbeddingStatus, string> = {
  embedded: "Embedding up to date",
  outdated: "Embedding out of date",
  pending: "No embedding",
};

const TYPE_COLORS: Record<string, string> = {
  pdf: "#ef4444",
  image: "#22c55e",
  text: "#3b82f6",
  email: "#f59e0b",
};

function formatFileSize(bytes: number | null): string {
  if (bytes === null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function ArtifactCard({ artifact, onClick, onDelete, compact }: ArtifactCardProps) {
  return (
    <div
      onClick={onClick ? () => onClick(artifact.id) : undefined}
      style={{
        padding: compact ? 8 : 12,
        borderRadius: 8,
        backgroundColor: "var(--surface)",
        border: "1px solid var(--border)",
        display: "flex",
        flexDirection: "column",
        gap: 4,
        cursor: onClick ? "pointer" : "default",
        transition: "border-color 0.2s",
      }}
      onMouseOver={onClick ? (e) => (e.currentTarget.style.borderColor = "var(--accent)") : undefined}
      onMouseOut={onClick ? (e) => (e.currentTarget.style.borderColor = "var(--border)") : undefined}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 6, flex: 1, minWidth: 0 }}>
          <span
            title={EMBEDDING_STATUS_LABEL[artifact.embedding_status]}
            style={{
              flexShrink: 0,
              width: 8,
              height: 8,
              borderRadius: "50%",
              backgroundColor: EMBEDDING_STATUS_COLOR[artifact.embedding_status],
              display: "inline-block",
              marginTop: 1,
            }}
          />
          <span
            style={{
              fontSize: "0.8125rem",
              fontWeight: 500,
              wordBreak: "break-word",
              minWidth: 0,
            }}
          >
            {artifact.filename}
          </span>
        </div>
        {onDelete && (
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(artifact.id); }}
            style={{
              background: "none",
              border: "none",
              color: "var(--text-muted)",
              cursor: "pointer",
              fontSize: "0.75rem",
              padding: "2px 6px",
              marginLeft: 4,
            }}
          >
            x
          </button>
        )}
      </div>
      <div
        style={{
          display: "flex",
          gap: 8,
          alignItems: "center",
          fontSize: "0.75rem",
          color: "var(--text-muted)",
        }}
      >
        <span
          style={{
            backgroundColor: TYPE_COLORS[artifact.artifact_type] || "var(--accent)",
            color: "white",
            padding: "1px 6px",
            borderRadius: 4,
            fontSize: "0.6875rem",
            fontWeight: 600,
            textTransform: "uppercase",
          }}
        >
          {artifact.artifact_type}
        </span>
        <span>{formatFileSize(artifact.file_size_bytes)}</span>
        <span>{formatDate(artifact.file_modified_at)}</span>
      </div>
    </div>
  );
}
