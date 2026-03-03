import { useState, useEffect, useCallback } from "react";
import { useArtifacts } from "../hooks/useArtifacts";
import { deleteArtifact } from "../api/artifacts";
import { triggerEmbed, triggerCluster } from "../api/processing";
import { getTimeline } from "../api/clusters";
import type { TimelineCluster } from "../types";
import DropZone from "./DropZone";
import ArtifactCard from "./ArtifactCard";
import ProcessingStatus from "./ProcessingStatus";
import Timeline from "./Timeline";
import ClusterPanel from "./ClusterPanel";
import ArtifactViewer from "./ArtifactViewer";

interface LayoutProps {
  backendStatus: "loading" | "connected" | "error";
}

export default function Layout({ backendStatus }: LayoutProps) {
  const { artifacts, loading, refresh } = useArtifacts();
  const [processing, setProcessing] = useState(false);
  const [timelineClusters, setTimelineClusters] = useState<TimelineCluster[]>([]);
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);
  const [selectedArtifactId, setSelectedArtifactId] = useState<string | null>(null);

  const refreshTimeline = useCallback(() => {
    getTimeline().then(setTimelineClusters).catch(console.error);
  }, []);

  useEffect(() => {
    refreshTimeline();
  }, [refreshTimeline]);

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
      // Refresh after a delay to let tasks complete
      setTimeout(() => {
        refresh();
        refreshTimeline();
      }, 2000);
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
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {timelineClusters.length > 0 && (
            <button
              onClick={() => {
                refresh();
                refreshTimeline();
              }}
              style={{
                background: "none",
                border: "1px solid var(--border)",
                color: "var(--text-muted)",
                padding: "4px 12px",
                borderRadius: 6,
                cursor: "pointer",
                fontSize: "0.75rem",
              }}
            >
              Refresh
            </button>
          )}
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
        </div>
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

          {/* Lenny the raccoon */}
          <div
            style={{
              marginTop: "auto",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 4,
              padding: 12,
            }}
          >
            <img
              src="/lenny.png"
              alt="Lenny the raccoon"
              style={{
                width: 192,
                height: 192,
                borderRadius: 10,
                objectFit: "cover",
              }}
            />
            <span style={{ fontSize: "0.625rem", color: "var(--text-muted)" }}>
              &copy; 2026, rainy-city-labs
            </span>
          </div>
        </aside>

        <main style={{ flex: 1, display: "flex", flexDirection: "column" }}>
          {/* Timeline */}
          <div style={{ borderBottom: "1px solid var(--border)", padding: "16px 24px" }}>
            <Timeline
              clusters={timelineClusters}
              onClusterClick={setSelectedClusterId}
              selectedClusterId={selectedClusterId}
            />
          </div>

          {/* Content area */}
          <div style={{ flex: 1, overflow: "auto" }}>
            {selectedArtifactId ? (
              <ArtifactViewer
                artifactId={selectedArtifactId}
                onClose={() => setSelectedArtifactId(null)}
              />
            ) : selectedClusterId ? (
              <ClusterPanel
                clusterId={selectedClusterId}
                onArtifactClick={setSelectedArtifactId}
              />
            ) : (
              <div style={{ padding: 24, color: "var(--text-muted)", textAlign: "center", marginTop: 40 }}>
                {timelineClusters.length > 0
                  ? "Click a cluster on the timeline to explore"
                  : artifacts.length === 0
                    ? "Drop files in the sidebar to get started"
                    : "Click Process to embed and cluster your artifacts"}
              </div>
            )}
          </div>
        </main>
      </div>

    </div>
  );
}
