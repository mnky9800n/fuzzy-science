import { useState } from "react";
import type { ResearchTheme } from "../types";

interface ThemesListProps {
  themes: ResearchTheme[];
  selectedThemeId: string | null;
  onThemeClick: (themeId: string) => void;
}

const THEME_COLORS = ["#8b5cf6", "#ec4899", "#06b6d4", "#f97316", "#14b8a6"];

export default function ThemesList({ themes, selectedThemeId, onThemeClick }: ThemesListProps) {
  const [collapsed, setCollapsed] = useState(false);

  if (themes.length === 0) return null;

  return (
    <div style={{ borderBottom: "1px solid var(--border)", flexShrink: 0 }}>
      <div
        onClick={() => setCollapsed(!collapsed)}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 24px",
          cursor: "pointer",
          userSelect: "none",
        }}
      >
        <span style={{ fontSize: "0.6875rem", color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em" }}>
          Research Themes ({themes.length})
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
          {collapsed ? "Show" : "Hide"}
        </span>
      </div>

      {!collapsed && (
        <div style={{ padding: "0 24px 10px", display: "flex", gap: 8, flexWrap: "wrap" }}>
          {themes.map((theme, i) => {
            const selected = theme.id === selectedThemeId;
            const color = THEME_COLORS[i % THEME_COLORS.length];
            return (
              <button
                key={theme.id}
                onClick={() => onThemeClick(theme.id)}
                style={{
                  padding: "5px 10px",
                  borderRadius: 6,
                  border: selected ? `2px solid ${color}` : "1px solid var(--border)",
                  backgroundColor: selected ? `${color}18` : "var(--surface)",
                  cursor: "pointer",
                  textAlign: "left",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  maxWidth: 320,
                  outline: "none",
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    backgroundColor: color,
                    flexShrink: 0,
                  }}
                />
                <span
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: selected ? 600 : 400,
                    color: selected ? color : "var(--text)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {theme.title}
                </span>
                {theme.is_novel && (
                  <span style={{ fontSize: "0.5rem", fontWeight: 700, color: "#22c55e" }}>NEW</span>
                )}
                <span style={{ fontSize: "0.625rem", color: "var(--text-muted)", flexShrink: 0 }}>
                  {theme.artifact_count}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
