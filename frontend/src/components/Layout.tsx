import DropZone from "./DropZone";
import ProcessingStatus from "./ProcessingStatus";

interface LayoutProps {
  backendStatus: "loading" | "connected" | "error";
}

export default function Layout({ backendStatus }: LayoutProps) {
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <header
        style={{
          padding: "16px 24px",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <h1 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Semantic Science</h1>
        <span
          style={{
            fontSize: "0.75rem",
            color:
              backendStatus === "connected"
                ? "var(--success)"
                : backendStatus === "error"
                  ? "var(--error)"
                  : "var(--text-muted)",
          }}
        >
          {backendStatus === "connected"
            ? "Connected to backend"
            : backendStatus === "error"
              ? "Backend unavailable"
              : "Connecting..."}
        </span>
      </header>
      <div style={{ display: "flex", flex: 1 }}>
        <aside
          style={{
            width: 320,
            borderRight: "1px solid var(--border)",
            padding: 16,
            display: "flex",
            flexDirection: "column",
            gap: 16,
          }}
        >
          <DropZone />
          <ProcessingStatus />
        </aside>
        <main style={{ flex: 1, padding: 24 }}>
          <p style={{ color: "var(--text-muted)" }}>
            Drop files in the sidebar to get started. After processing, the timeline will appear here.
          </p>
        </main>
      </div>
    </div>
  );
}
