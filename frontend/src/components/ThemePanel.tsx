import { useState, useEffect } from "react";
import { getThemeDetail } from "../api/themes";
import type { ThemeDetail, ThemeArtifact } from "../types";

interface ThemePanelProps {
  themeId: string;
  onArtifactClick: (artifactId: string) => void;
  onClusterClick: (clusterId: string) => void;
}

const TYPE_COLORS: Record<string, string> = {
  pdf: "#ef4444",
  image: "#22c55e",
  text: "#3b82f6",
  email: "#f59e0b",
};

export default function ThemePanel({ themeId, onArtifactClick, onClusterClick }: ThemePanelProps) {
  const [theme, setTheme] = useState<ThemeDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getThemeDetail(themeId)
      .then(setTheme)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [themeId]);

  if (loading) {
    return <div style={{ padding: 16, color: "var(--text-muted)" }}>Loading theme...</div>;
  }

  if (!theme) {
    return <div style={{ padding: 16, color: "var(--error)" }}>Failed to load theme</div>;
  }

  return (
    <div style={{ padding: 16 }}>
      {/* Theme header */}
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 8 }}>
        <h3 style={{ fontSize: "1rem", fontWeight: 600 }}>{theme.title}</h3>
        {theme.is_novel && (
          <span
            style={{
              fontSize: "0.625rem",
              fontWeight: 700,
              color: "#22c55e",
              backgroundColor: "rgba(34,197,94,0.15)",
              padding: "2px 6px",
              borderRadius: 4,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            New direction
          </span>
        )}
      </div>

      {/* Description */}
      {theme.description && (
        <div
          style={{
            padding: 12,
            backgroundColor: "var(--surface)",
            borderRadius: 8,
            marginBottom: 16,
            fontSize: "0.875rem",
            lineHeight: 1.6,
            borderLeft: "3px solid #8b5cf6",
          }}
        >
          {theme.description}
        </div>
      )}

      {/* Time range */}
      {theme.time_first_seen && theme.time_latest && (
        <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: 16 }}>
          {new Date(theme.time_first_seen).toLocaleDateString()} — {new Date(theme.time_latest).toLocaleDateString()}
        </p>
      )}

      {/* Contributing clusters */}
      {theme.clusters.length > 0 && (
        <>
          <h4 style={{ fontSize: "0.8125rem", fontWeight: 500, marginBottom: 8, color: "var(--text-muted)" }}>
            Contributing clusters ({theme.clusters.length})
          </h4>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 }}>
            {theme.clusters.map((c) => (
              <div
                key={c.id}
                onClick={() => onClusterClick(c.id)}
                style={{
                  padding: 8,
                  borderRadius: 6,
                  backgroundColor: "var(--surface)",
                  border: "1px solid var(--border)",
                  cursor: "pointer",
                  transition: "border-color 0.2s",
                }}
                onMouseOver={(e) => (e.currentTarget.style.borderColor = "var(--accent)")}
                onMouseOut={(e) => (e.currentTarget.style.borderColor = "var(--border)")}
              >
                <div style={{ fontSize: "0.8125rem", fontWeight: 500 }}>{c.label}</div>
                {c.takeaway && (
                  <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: 2 }}>
                    {c.takeaway.length > 120 ? c.takeaway.slice(0, 120) + "..." : c.takeaway}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* Supporting artifacts */}
      <h4 style={{ fontSize: "0.8125rem", fontWeight: 500, marginBottom: 8, color: "var(--text-muted)" }}>
        Supporting artifacts ({theme.artifacts.length})
      </h4>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {theme.artifacts.map((artifact: ThemeArtifact) => (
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
            onMouseOver={(e) => (e.currentTarget.style.borderColor = "#8b5cf6")}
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
              {artifact.relevance_score !== null && (
                <span>relevance: {artifact.relevance_score.toFixed(3)}</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
