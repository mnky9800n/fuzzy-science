import { useProcessingStatus } from "../hooks/useProcessingStatus";

export default function ProcessingStatus() {
  const { events, connected } = useProcessingStatus();

  const latestProgress = [...events]
    .reverse()
    .find((e) => e.type === "embedding_progress" || e.type === "clustering_progress");
  const latestComplete = [...events]
    .reverse()
    .find((e) => e.type === "embedding_complete" || e.type === "clustering_complete");

  return (
    <div
      style={{
        padding: 12,
        borderRadius: 8,
        backgroundColor: "var(--surface)",
        fontSize: "0.875rem",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontWeight: 500 }}>Processing</span>
        <span
          style={{
            fontSize: "0.6875rem",
            color: connected ? "var(--success)" : "var(--text-muted)",
          }}
        >
          {connected ? "Live" : "Disconnected"}
        </span>
      </div>

      {latestProgress && !latestComplete && (
        <div>
          <div
            style={{
              height: 4,
              backgroundColor: "var(--border)",
              borderRadius: 2,
              overflow: "hidden",
              marginBottom: 6,
            }}
          >
            <div
              style={{
                height: "100%",
                backgroundColor: "var(--accent)",
                borderRadius: 2,
                width: `${((latestProgress.progress ?? 0) / (latestProgress.total ?? 1)) * 100}%`,
                transition: "width 0.3s ease",
              }}
            />
          </div>
          <p style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>
            {latestProgress.message}
          </p>
        </div>
      )}

      {latestComplete && (
        <p style={{ color: "var(--success)", fontSize: "0.75rem" }}>
          {latestComplete.message}
        </p>
      )}

      {!latestProgress && !latestComplete && (
        <p style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>
          No processing tasks running
        </p>
      )}
    </div>
  );
}
