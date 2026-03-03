import { useState } from "react";
import { useArtifacts } from "../hooks/useArtifacts";
import { deleteArtifact } from "../api/artifacts";
import { triggerEmbed, triggerCluster } from "../api/processing";
import DropZone from "./DropZone";
import ArtifactCard from "./ArtifactCard";
import ProcessingStatus from "./ProcessingStatus";

interface LayoutProps {
  backendStatus: "loading" | "connected" | "error";
}

export default function Layout({ backendStatus }: LayoutProps) {
  const { artifacts, loading, refresh } = useArtifacts();
  const [processing, setProcessing] = useState(false);

  const handleDelete = async (id: string) => {
    await deleteArtifact(id);
    refresh();
  };

  const handleProcess = async () => {
    setProcessing(true);
    try {
      await triggerEmbed();
      await triggerCluster();
    } catch (err) {
      console.error("Processing failed:", err);
    } finally {
      setProcessing(false);
    }
  };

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
            overflowY: "auto",
          }}
        >
          <DropZone onUploadComplete={refresh} />

          <button
            onClick={handleProcess}
            disabled={processing || artifacts.length === 0}
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "none",
              backgroundColor: processing || artifacts.length === 0 ? "var(--border)" : "var(--accent)",
              color: processing || artifacts.length === 0 ? "var(--text-muted)" : "white",
              fontWeight: 600,
              fontSize: "0.875rem",
              cursor: processing || artifacts.length === 0 ? "not-allowed" : "pointer",
              transition: "background-color 0.2s",
            }}
          >
            {processing ? "Processing..." : "Process"}
          </button>

          <ProcessingStatus />

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {loading ? (
              <p style={{ color: "var(--text-muted)", fontSize: "0.8125rem" }}>Loading artifacts...</p>
            ) : artifacts.length === 0 ? (
              <p style={{ color: "var(--text-muted)", fontSize: "0.8125rem" }}>No artifacts yet</p>
            ) : (
              <>
                <p style={{ color: "var(--text-muted)", fontSize: "0.75rem", fontWeight: 500 }}>
                  {artifacts.length} artifact{artifacts.length !== 1 ? "s" : ""}
                </p>
                {artifacts.map((a) => (
                  <ArtifactCard key={a.id} artifact={a} onDelete={handleDelete} />
                ))}
              </>
            )}
          </div>
        </aside>
        <main style={{ flex: 1, padding: 24 }}>
          <p style={{ color: "var(--text-muted)" }}>
            {artifacts.length === 0
              ? "Drop files in the sidebar to get started. After processing, the timeline will appear here."
              : "Click \"Process\" to embed and cluster your artifacts. The timeline will appear here."}
          </p>
        </main>
      </div>
    </div>
  );
}
