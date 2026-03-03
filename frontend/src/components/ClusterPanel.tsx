import { useState, useEffect } from "react";
import { getClusterDetail } from "../api/clusters";
import type { ClusterDetail, ClusterArtifact } from "../types";

interface ClusterPanelProps {
  clusterId: string;
  onArtifactClick: (artifactId: string) => void;
}

const TYPE_COLORS: Record<string, string> = {
  pdf: "#ef4444",
  image: "#22c55e",
  text: "#3b82f6",
};

export default function ClusterPanel({ clusterId, onArtifactClick }: ClusterPanelProps) {
  const [cluster, setCluster] = useState<ClusterDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getClusterDetail(clusterId)
      .then(setCluster)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [clusterId]);

  if (loading) {
    return <div style={{ padding: 16, color: "var(--text-muted)" }}>Loading cluster...</div>;
  }

  if (!cluster) {
    return <div style={{ padding: 16, color: "var(--error)" }}>Failed to load cluster</div>;
  }

  return (
    <div style={{ padding: 16 }}>
      <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: 8 }}>
        {cluster.label || "Cluster"}
      </h3>

      {cluster.takeaway && (
        <div
          style={{
            padding: 12,
            backgroundColor: "var(--surface)",
            borderRadius: 8,
            marginBottom: 16,
            fontSize: "0.875rem",
            lineHeight: 1.6,
            borderLeft: "3px solid var(--accent)",
          }}
        >
          {cluster.takeaway}
        </div>
      )}

      {cluster.time_start && cluster.time_end && (
        <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: 16 }}>
          {new Date(cluster.time_start).toLocaleDateString()} — {new Date(cluster.time_end).toLocaleDateString()}
        </p>
      )}

      <h4 style={{ fontSize: "0.8125rem", fontWeight: 500, marginBottom: 8, color: "var(--text-muted)" }}>
        Artifacts ({cluster.artifacts.length})
      </h4>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {cluster.artifacts.map((artifact: ClusterArtifact) => (
          <div
            key={artifact.id}
            onClick={() => onArtifactClick(artifact.id)}
            style={{
              padding: 10,
              borderRadius: 6,
              backgroundColor: "var(--surface)",
              border: "1px solid var(--border)",
              cursor: "pointer",
              transition: "border-color 0.2s",
            }}
            onMouseOver={(e) => (e.currentTarget.style.borderColor = "var(--accent)")}
            onMouseOut={(e) => (e.currentTarget.style.borderColor = "var(--border)")}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "0.8125rem", fontWeight: 500 }}>{artifact.filename}</span>
              <span style={{ fontSize: "0.6875rem", color: "var(--text-muted)" }}>
                #{artifact.rank}
              </span>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 4, fontSize: "0.75rem", color: "var(--text-muted)" }}>
              <span
                style={{
                  backgroundColor: TYPE_COLORS[artifact.artifact_type] || "var(--accent)",
                  color: "white",
                  padding: "1px 5px",
                  borderRadius: 3,
                  fontSize: "0.625rem",
                  fontWeight: 600,
                  textTransform: "uppercase",
                }}
              >
                {artifact.artifact_type}
              </span>
              {artifact.similarity_score !== null && (
                <span>sim: {artifact.similarity_score.toFixed(3)}</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
