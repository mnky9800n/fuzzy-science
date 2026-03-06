import { useState, useEffect, useCallback, useRef } from "react";
import { useArtifacts } from "../hooks/useArtifacts";
import { deleteArtifact } from "../api/artifacts";
import { triggerEmbed, triggerCluster, waitForTask } from "../api/processing";
import { getTimeline } from "../api/clusters";
import { getThemes } from "../api/themes";
import type { TimelineCluster, ResearchTheme } from "../types";
import DropZone from "./DropZone";
import ProcessingStatus from "./ProcessingStatus";
import ArtifactGrid from "./ArtifactGrid";
import Timeline from "./Timeline";
import ClusterPanel from "./ClusterPanel";
import ThemePanel from "./ThemePanel";
import ThemesList from "./ThemesList";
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
  const [themes, setThemes] = useState<ResearchTheme[]>([]);
  const [selectedThemeId, setSelectedThemeId] = useState<string | null>(null);
  const [timelineHeight, setTimelineHeight] = useState(250);
  const [timelineCollapsed, setTimelineCollapsed] = useState(false);
  const dragging = useRef(false);
  const startY = useRef(0);
  const startHeight = useRef(0);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!dragging.current) return;
      const delta = e.clientY - startY.current;
      setTimelineHeight(Math.max(80, Math.min(600, startHeight.current + delta)));
    };
    const onMouseUp = () => {
      dragging.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  const refreshTimeline = useCallback(() => {
    getTimeline().then(setTimelineClusters).catch(console.error);
    getThemes().then(setThemes).catch(console.error);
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
      // Start embedding and wait for it to finish
      const embedResult = await triggerEmbed();
      const embedStatus = await waitForTask(embedResult.task_id);

      if (embedStatus.status === "FAILURE") {
        console.error("Embedding failed:", embedStatus.result);
        return;
      }

      // Now start clustering (embeddings are ready)
      const clusterResult = await triggerCluster();
      await waitForTask(clusterResult.task_id);

      // Refresh data
      refresh();
      refreshTimeline();
    } catch (err) {
      console.error("Processing failed:", err);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden" }}>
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
      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        <aside
          style={{
            width: 320,
            minWidth: 320,
            borderRight: "1px solid var(--border)",
            padding: 16,
            display: "flex",
            flexDirection: "column",
            gap: 16,
            height: "100%",
            overflow: "hidden",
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

          {!loading && artifacts.length > 0 && (
            <p style={{ color: "var(--text-muted)", fontSize: "0.75rem", fontWeight: 500 }}>
              {artifacts.length} artifact{artifacts.length !== 1 ? "s" : ""} loaded
            </p>
          )}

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
          <div style={{ borderBottom: "1px solid var(--border)", flexShrink: 0 }}>
            <div
              onClick={() => setTimelineCollapsed(!timelineCollapsed)}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "6px 24px",
                cursor: "pointer",
                userSelect: "none",
              }}
            >
              <span style={{ fontSize: "0.6875rem", color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Timeline
              </span>
              <span
                style={{
                  fontSize: "0.6875rem",
                  color: "var(--text-muted)",
                  border: "1px solid var(--border)",
                  borderRadius: 4,
                  padding: "1px 8px",
                  backgroundColor: "var(--surface)",
                }}
              >
                {timelineCollapsed ? "Show" : "Hide"}
              </span>
            </div>
            {!timelineCollapsed && (
              <>
                <div style={{ height: timelineHeight, minHeight: 80, padding: "0 24px 16px", overflow: "hidden" }}>
                  <Timeline
                    clusters={timelineClusters}
                    artifacts={artifacts}
                    onClusterClick={(id) => { setSelectedClusterId(id); setSelectedThemeId(null); setSelectedArtifactId(null); }}
                    selectedClusterId={selectedClusterId}
                    height={timelineHeight - 16}
                  />
                </div>
                {/* Drag handle */}
                <div
                  onMouseDown={(e) => {
                    dragging.current = true;
                    startY.current = e.clientY;
                    startHeight.current = timelineHeight;
                    document.body.style.cursor = "row-resize";
                    document.body.style.userSelect = "none";
                  }}
                  style={{
                    height: 5,
                    cursor: "row-resize",
                    backgroundColor: "var(--border)",
                    flexShrink: 0,
                  }}
                  onMouseOver={(e) => (e.currentTarget.style.backgroundColor = "var(--accent)")}
                  onMouseOut={(e) => (e.currentTarget.style.backgroundColor = "var(--border)")}
                />
              </>
            )}
          </div>

          {/* Themes bar */}
          {themes.length > 0 && (
            <ThemesList
              themes={themes}
              selectedThemeId={selectedThemeId}
              onThemeClick={(id) => {
                setSelectedThemeId(selectedThemeId === id ? null : id);
                setSelectedClusterId(null);
                setSelectedArtifactId(null);
              }}
            />
          )}

          {/* Content area */}
          <div style={{ flex: 1, overflow: "auto" }}>
            {selectedArtifactId ? (
              <ArtifactViewer
                artifactId={selectedArtifactId}
                onClose={() => setSelectedArtifactId(null)}
              />
            ) : selectedThemeId ? (
              <ThemePanel
                themeId={selectedThemeId}
                onArtifactClick={setSelectedArtifactId}
                onClusterClick={(id) => {
                  setSelectedClusterId(id);
                  setSelectedThemeId(null);
                }}
              />
            ) : selectedClusterId ? (
              <ClusterPanel
                clusterId={selectedClusterId}
                onArtifactClick={setSelectedArtifactId}
              />
            ) : artifacts.length > 0 ? (
              <ArtifactGrid
                artifacts={artifacts}
                onArtifactClick={setSelectedArtifactId}
                onDelete={handleDelete}
              />
            ) : (
              <div style={{ padding: 24, color: "var(--text-muted)", textAlign: "center", marginTop: 40 }}>
                Drop files in the sidebar to get started
              </div>
            )}
          </div>
        </main>
      </div>

    </div>
  );
}
