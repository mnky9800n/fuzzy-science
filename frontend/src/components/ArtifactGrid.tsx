import { useState, useMemo } from "react";
import type { Artifact } from "../types";
import ArtifactCard from "./ArtifactCard";

interface ArtifactGridProps {
  artifacts: Artifact[];
  onArtifactClick: (id: string) => void;
  onDelete: (id: string) => void;
}

type SortKey = "filename" | "artifact_type" | "file_modified_at" | "ingested_at";
type FilterType = "all" | "pdf" | "image" | "text" | "email";

export default function ArtifactGrid({ artifacts, onArtifactClick, onDelete }: ArtifactGridProps) {
  const [filter, setFilter] = useState<FilterType>("all");
  const [sort, setSort] = useState<SortKey>("ingested_at");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    let list = artifacts;
    if (filter !== "all") {
      list = list.filter((a) => a.artifact_type === filter);
    }
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((a) => a.filename.toLowerCase().includes(q));
    }
    list = [...list].sort((a, b) => {
      if (sort === "filename") return a.filename.localeCompare(b.filename);
      if (sort === "artifact_type") return a.artifact_type.localeCompare(b.artifact_type);
      if (sort === "file_modified_at") {
        return (b.file_modified_at || "").localeCompare(a.file_modified_at || "");
      }
      return (b.ingested_at || "").localeCompare(a.ingested_at || "");
    });
    return list;
  }, [artifacts, filter, sort, search]);

  const counts = useMemo(() => {
    const c = { all: artifacts.length, pdf: 0, image: 0, text: 0, email: 0 };
    for (const a of artifacts) {
      if (a.artifact_type in c) c[a.artifact_type as FilterType]++;
    }
    return c;
  }, [artifacts]);

  const pillStyle = (active: boolean): React.CSSProperties => ({
    padding: "4px 10px",
    borderRadius: 6,
    border: "1px solid var(--border)",
    backgroundColor: active ? "var(--accent)" : "transparent",
    color: active ? "white" : "var(--text-muted)",
    fontSize: "0.75rem",
    cursor: "pointer",
    fontWeight: active ? 600 : 400,
  });

  return (
    <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16, height: "100%" }}>
      {/* Toolbar */}
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        {/* Filter pills */}
        <div style={{ display: "flex", gap: 6 }}>
          {(["all", "pdf", "image", "text", "email"] as FilterType[]).map((f) => (
            <button key={f} onClick={() => setFilter(f)} style={pillStyle(filter === f)}>
              {f === "all" ? "All" : f.toUpperCase()} ({counts[f]})
            </button>
          ))}
        </div>

        {/* Search */}
        <input
          type="text"
          placeholder="Search filenames..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            padding: "5px 10px",
            borderRadius: 6,
            border: "1px solid var(--border)",
            backgroundColor: "var(--bg)",
            color: "var(--text)",
            fontSize: "0.8125rem",
            outline: "none",
            flex: 1,
            minWidth: 150,
            maxWidth: 280,
          }}
        />

        {/* Sort */}
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          style={{
            padding: "5px 8px",
            borderRadius: 6,
            border: "1px solid var(--border)",
            backgroundColor: "var(--bg)",
            color: "var(--text)",
            fontSize: "0.75rem",
            outline: "none",
          }}
        >
          <option value="ingested_at">Newest first</option>
          <option value="file_modified_at">Modified date</option>
          <option value="filename">Name</option>
          <option value="artifact_type">Type</option>
        </select>
      </div>

      {/* Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
          gap: 12,
          overflowY: "auto",
          flex: 1,
        }}
      >
        {filtered.map((a) => (
          <ArtifactCard key={a.id} artifact={a} onClick={onArtifactClick} onDelete={onDelete} />
        ))}
      </div>

      {filtered.length === 0 && (
        <p style={{ color: "var(--text-muted)", textAlign: "center", fontSize: "0.875rem" }}>
          No artifacts match your filters
        </p>
      )}
    </div>
  );
}
