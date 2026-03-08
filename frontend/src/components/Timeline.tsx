import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import * as d3 from "d3";
import type { TimelineCluster, Artifact } from "../types";

interface TimelineProps {
  clusters: TimelineCluster[];
  artifacts: Artifact[];
  onClusterClick: (clusterId: string) => void;
  selectedClusterId?: string | null;
  height?: number;
}

function ZoomControls({ isZoomed, onZoomIn, onZoomOut, onReset }: {
  isZoomed: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
}) {
  const btnStyle: React.CSSProperties = {
    padding: "2px 7px",
    borderRadius: 4,
    border: "1px solid var(--border)",
    backgroundColor: "var(--surface)",
    color: "var(--text-muted)",
    fontSize: "0.8125rem",
    cursor: "pointer",
    lineHeight: 1,
    fontWeight: 600,
  };
  return (
    <div style={{ position: "absolute", top: 4, right: 4, display: "flex", gap: 3, zIndex: 5 }}>
      <button onClick={onZoomIn} style={btnStyle} title="Zoom in">+</button>
      <button onClick={onZoomOut} style={btnStyle} title="Zoom out">&minus;</button>
      {isZoomed && <button onClick={onReset} style={{ ...btnStyle, fontSize: "0.6875rem" }}>Reset</button>}
    </div>
  );
}

const COLORS = [
  "#6c63ff", "#22c55e", "#f59e0b", "#ef4444", "#3b82f6",
  "#ec4899", "#14b8a6", "#f97316", "#8b5cf6", "#06b6d4",
];

type TabId = "activity" | "clusters";

export default function Timeline({ clusters, artifacts, onClusterClick, selectedClusterId, height: panelHeight }: TimelineProps) {
  const validClusters = useMemo(
    () => clusters.filter((c) => c.time_start && c.time_end),
    [clusters],
  );
  const hasClusters = validClusters.length > 0;

  const [activeTab, setActiveTab] = useState<TabId>("activity");

  useEffect(() => {
    if (hasClusters) setActiveTab("clusters");
  }, [hasClusters]);

  const tabs: { id: TabId; label: string; show: boolean }[] = [
    { id: "activity", label: "Activity", show: artifacts.length > 0 },
    { id: "clusters", label: `Clusters (${validClusters.length})`, show: hasClusters },
  ];

  const visibleTabs = tabs.filter((t) => t.show);

  if (visibleTabs.length === 0) {
    return (
      <div style={{ padding: 24, color: "var(--text-muted)", textAlign: "center" }}>
        No clusters yet. Upload artifacts and click Process.
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", gap: 4, marginBottom: 8 }}>
        {visibleTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: "4px 12px",
              borderRadius: 6,
              border: "1px solid var(--border)",
              backgroundColor: activeTab === tab.id ? "var(--accent)" : "transparent",
              color: activeTab === tab.id ? "white" : "var(--text-muted)",
              fontSize: "0.75rem",
              fontWeight: activeTab === tab.id ? 600 : 400,
              cursor: "pointer",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "activity" && (
        <ActivityChart artifacts={artifacts} height={panelHeight ? panelHeight - 36 : undefined} />
      )}
      {activeTab === "clusters" && (
        <ClusterChart
          clusters={validClusters}
          artifacts={artifacts}
          onClusterClick={onClusterClick}
          selectedClusterId={selectedClusterId}
          height={panelHeight ? panelHeight - 36 : undefined}
        />
      )}
    </div>
  );
}

/* ── Activity histogram (stacked by type) ── */

const TYPE_COLORS: Record<string, string> = {
  pdf: "#ef4444",
  image: "#22c55e",
  text: "#3b82f6",
  email: "#f59e0b",
};
const TYPE_ORDER = ["email", "text", "image", "pdf"];

interface TypedWeekBin {
  x0: Date;
  x1: Date;
  counts: Record<string, number>;
  total: number;
}

function ActivityChart({ artifacts, height: chartHeight }: { artifacts: Artifact[]; height?: number }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown>>();
  const [isZoomed, setIsZoomed] = useState(false);

  const weekBins = useMemo<TypedWeekBin[]>(() => {
    const dated = artifacts
      .filter((a) => a.file_modified_at)
      .map((a) => ({ date: new Date(a.file_modified_at!), type: a.artifact_type }))
      .filter((d) => !isNaN(d.date.getTime()));
    if (dated.length === 0) return [];

    const extent = d3.extent(dated, (d) => d.date) as [Date, Date];
    const weeks = d3.timeWeek.range(extent[0], d3.timeWeek.ceil(extent[1]));
    if (weeks.length === 0) weeks.push(extent[0]);

    const bins: TypedWeekBin[] = [];
    for (let i = 0; i < weeks.length; i++) {
      const x0 = weeks[i];
      const x1 = i + 1 < weeks.length ? weeks[i + 1] : d3.timeWeek.offset(x0, 1);
      const counts: Record<string, number> = {};
      let total = 0;
      for (const d of dated) {
        if (d.date >= x0 && d.date < x1) {
          counts[d.type] = (counts[d.type] || 0) + 1;
          total++;
        }
      }
      if (total > 0) bins.push({ x0, x1, counts, total });
    }
    return bins;
  }, [artifacts]);

  const resetZoom = useCallback(() => {
    if (svgRef.current && zoomRef.current) {
      d3.select(svgRef.current)
        .transition()
        .duration(300)
        .call(zoomRef.current.transform, d3.zoomIdentity);
    }
  }, []);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current || weekBins.length === 0) return;

    const container = containerRef.current;
    const width = container.clientWidth;
    const height = chartHeight || 140;
    const margin = { top: 16, right: 20, bottom: 30, left: 40 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();
    svg.attr("width", width).attr("height", height);

    // Clip path
    svg.append("defs").append("clipPath").attr("id", "clip-activity")
      .append("rect").attr("width", innerWidth).attr("height", innerHeight);

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    // X scale
    const allDates = weekBins.flatMap((b) => [b.x0, b.x1]);
    const timeExtent = d3.extent(allDates) as [Date, Date];
    const range = timeExtent[1].getTime() - timeExtent[0].getTime();
    const pad = Math.max(range * 0.03, 7 * 24 * 60 * 60 * 1000);

    const xScale = d3
      .scaleTime()
      .domain([new Date(timeExtent[0].getTime() - pad), new Date(timeExtent[1].getTime() + pad)])
      .range([0, innerWidth]);

    const xScaleOrig = xScale.copy();

    // Y scale
    const maxCount = d3.max(weekBins, (d) => d.total) || 1;
    const yScale = d3
      .scaleLog()
      .domain([0.5, maxCount * 1.2])
      .range([innerHeight, 0])
      .clamp(true);

    // X axis
    const xAxisG = g.append("g")
      .attr("transform", `translate(0,${innerHeight})`);
    const xAxis = d3.axisBottom(xScale).ticks(6).tickFormat(d3.timeFormat("%b %Y") as any);
    xAxisG.call(xAxis).selectAll("text").style("fill", "#8b8fa3").style("font-size", "13px");

    // Y axis
    g.append("g")
      .call(d3.axisLeft(yScale).ticks(4, "~s"))
      .selectAll("text")
      .style("fill", "#8b8fa3")
      .style("font-size", "13px");

    g.selectAll(".tick line").remove();
    g.selectAll("path.domain").style("stroke", "#2a2d3a");

    // Content group (clipped)
    const content = g.append("g").attr("clip-path", "url(#clip-activity)");

    function drawBars(xS: d3.ScaleTime<number, number>) {
      content.selectAll("rect.bar").remove();
      for (const bin of weekBins) {
        const x = xS(bin.x0);
        const barWidth = Math.max(2, xS(bin.x1) - xS(bin.x0) - 1);
        const totalBarHeight = innerHeight - yScale(bin.total);
        let yOffset = 0;

        for (const type of TYPE_ORDER) {
          const count = bin.counts[type] || 0;
          if (count === 0) continue;
          const segmentHeight = (count / bin.total) * totalBarHeight;

          content.append("rect")
            .attr("class", "bar")
            .attr("x", x)
            .attr("y", yScale(bin.total) + yOffset)
            .attr("width", barWidth)
            .attr("height", segmentHeight)
            .attr("fill", TYPE_COLORS[type] || "#8b8fa3")
            .attr("rx", yOffset === 0 ? 1 : 0)
            .attr("opacity", 0.85);

          yOffset += segmentHeight;
        }
      }
    }

    drawBars(xScale);

    // Y label
    g.append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -innerHeight / 2)
      .attr("y", -30)
      .attr("text-anchor", "middle")
      .style("fill", "#8b8fa3")
      .style("font-size", "12px")
      .text("files / week");

    // Legend
    const legend = g.append("g").attr("transform", `translate(${innerWidth - 180}, 0)`);
    const types = TYPE_ORDER.filter((t) => weekBins.some((b) => b.counts[t]));
    types.forEach((type, i) => {
      const lg = legend.append("g").attr("transform", `translate(${i * 50}, 0)`);
      lg.append("rect").attr("width", 8).attr("height", 8).attr("rx", 2)
        .attr("fill", TYPE_COLORS[type] || "#8b8fa3").attr("opacity", 0.85);
      lg.append("text").attr("x", 11).attr("y", 8)
        .style("fill", "#8b8fa3").style("font-size", "12px").text(type);
    });

    // Zoom behavior
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 50])
      .translateExtent([[0, 0], [width, height]])
      .extent([[margin.left, margin.top], [width - margin.right, height - margin.bottom]])
      .on("zoom", (event) => {
        const newX = event.transform.rescaleX(xScaleOrig);
        xScale.domain(newX.domain());
        xAxisG.call(xAxis);
        xAxisG.selectAll("text").style("fill", "#8b8fa3").style("font-size", "13px");
        drawBars(newX);
        setIsZoomed(event.transform.k !== 1 || event.transform.x !== 0);
      });

    svg.call(zoom);
    zoomRef.current = zoom;

  }, [weekBins, chartHeight]);

  const zoomIn = useCallback(() => {
    if (svgRef.current && zoomRef.current) {
      d3.select(svgRef.current).transition().duration(300)
        .call(zoomRef.current.scaleBy, 2);
    }
  }, []);
  const zoomOut = useCallback(() => {
    if (svgRef.current && zoomRef.current) {
      d3.select(svgRef.current).transition().duration(300)
        .call(zoomRef.current.scaleBy, 0.5);
    }
  }, []);

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%" }}>
      <ZoomControls isZoomed={isZoomed} onZoomIn={zoomIn} onZoomOut={zoomOut} onReset={resetZoom} />
      <svg ref={svgRef} style={{ cursor: "grab" }} />
    </div>
  );
}

/* ── Cluster timeline ── */

function ClusterChart({
  clusters,
  artifacts,
  onClusterClick,
  selectedClusterId,
  height: chartHeight,
}: {
  clusters: TimelineCluster[];
  artifacts: Artifact[];
  onClusterClick: (id: string) => void;
  selectedClusterId?: string | null;
  height?: number;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown>>();
  const [isZoomed, setIsZoomed] = useState(false);

  const weekBins = useMemo(() => {
    const dated = artifacts
      .map((a) => (a.file_modified_at ? new Date(a.file_modified_at) : null))
      .filter((d): d is Date => d !== null && !isNaN(d.getTime()));
    if (dated.length === 0) return [];
    const extent = d3.extent(dated) as [Date, Date];
    const binGen = d3
      .bin<Date, Date>()
      .value((d) => d)
      .domain(extent)
      .thresholds(d3.timeWeek.range(extent[0], extent[1]));
    return binGen(dated);
  }, [artifacts]);

  const resetZoom = useCallback(() => {
    if (svgRef.current && zoomRef.current) {
      d3.select(svgRef.current)
        .transition()
        .duration(300)
        .call(zoomRef.current.transform, d3.zoomIdentity);
    }
  }, []);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current || clusters.length === 0) return;

    const container = containerRef.current;
    const width = container.clientWidth;
    const minHeight = chartHeight || 160;
    const clusterCount = clusters.length;
    const neededHeight = Math.max(minHeight, clusterCount * 20 + 80);
    const height = neededHeight;
    const margin = { top: 20, right: 20, bottom: 40, left: 160 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();
    svg.attr("width", width).attr("height", height);

    // Clip path
    svg.append("defs").append("clipPath").attr("id", "clip-clusters")
      .append("rect").attr("width", innerWidth).attr("height", innerHeight);

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    // Shared time domain
    const allDates: Date[] = [];
    for (const c of clusters) {
      allDates.push(new Date(c.time_start!));
      allDates.push(new Date(c.time_end!));
    }
    for (const bin of weekBins) {
      if (bin.x0) allDates.push(bin.x0);
      if (bin.x1) allDates.push(bin.x1);
    }

    const timeExtent = d3.extent(allDates) as [Date, Date];
    const range = timeExtent[1].getTime() - timeExtent[0].getTime();
    const padding = Math.max(range * 0.05, 7 * 24 * 60 * 60 * 1000);

    const xScale = d3
      .scaleTime()
      .domain([new Date(timeExtent[0].getTime() - padding), new Date(timeExtent[1].getTime() + padding)])
      .range([0, innerWidth]);

    const xScaleOrig = xScale.copy();

    // X axis
    const xAxisG = g.append("g")
      .attr("transform", `translate(0,${innerHeight})`);
    const xAxis = d3.axisBottom(xScale).ticks(6).tickFormat(d3.timeFormat("%b %Y") as any);
    xAxisG.call(xAxis).selectAll("text").style("fill", "#8b8fa3").style("font-size", "13px");

    g.selectAll(".tick line").remove();
    g.selectAll("path.domain").style("stroke", "#2a2d3a");

    // Content group (clipped)
    const content = g.append("g").attr("clip-path", "url(#clip-clusters)");

    // Sorted clusters
    const sorted = [...clusters].sort(
      (a, b) => new Date(a.time_start!).getTime() - new Date(b.time_start!).getTime(),
    );

    const gap = 3;
    const bandHeight = 16;

    // Tooltip
    const tooltip = d3
      .select(container)
      .selectAll("div.tooltip")
      .data([null])
      .join("div")
      .attr("class", "tooltip")
      .style("position", "absolute")
      .style("background", "#1a1d27")
      .style("border", "1px solid #2a2d3a")
      .style("padding", "8px 12px")
      .style("border-radius", "6px")
      .style("font-size", "13px")
      .style("color", "#e1e4ed")
      .style("pointer-events", "none")
      .style("opacity", 0)
      .style("z-index", 10);

    function drawContent(xS: d3.ScaleTime<number, number>) {
      content.selectAll("*").remove();

      // Background activity bars
      if (weekBins.length > 0) {
        const maxCount = d3.max(weekBins, (d) => d.length) || 1;
        const yScale = d3.scaleLog().domain([0.5, maxCount * 1.2]).range([0, innerHeight * 0.35]).clamp(true);

        for (const bin of weekBins) {
          if (bin.length === 0) continue;
          content.append("rect")
            .attr("x", xS(bin.x0!))
            .attr("y", innerHeight - yScale(bin.length))
            .attr("width", Math.max(2, xS(bin.x1!) - xS(bin.x0!) - 1))
            .attr("height", yScale(bin.length))
            .attr("fill", "#39ff14")
            .attr("rx", 1)
            .attr("opacity", 0.15);
        }
      }

      // Cluster bands
      for (let idx = 0; idx < sorted.length; idx++) {
        const c = sorted[idx];
        const x = xS(new Date(c.time_start!));
        const w = Math.max(6, xS(new Date(c.time_end!)) - x);
        const y = idx * (bandHeight + gap);

        const rect = content.append("rect")
          .attr("x", x)
          .attr("y", y)
          .attr("width", w)
          .attr("height", bandHeight)
          .attr("rx", 4)
          .attr("fill", COLORS[idx % COLORS.length])
          .attr("opacity", c.id === selectedClusterId ? 1 : 0.7)
          .attr("stroke", c.id === selectedClusterId ? "white" : "none")
          .attr("stroke-width", 2)
          .style("cursor", "pointer")
          .datum(c);

        rect.on("click", (_, d) => onClusterClick(d.id))
          .on("mouseover", function () { d3.select(this).attr("opacity", 1); })
          .on("mouseout", function (_, d) {
            d3.select(this).attr("opacity", d.id === selectedClusterId ? 1 : 0.7);
          })
          .on("mousemove", function (event, d) {
            tooltip
              .style("opacity", 1)
              .style("left", event.offsetX + 10 + "px")
              .style("top", event.offsetY - 10 + "px")
              .html(
                `<strong>${d.label || "Cluster"}</strong><br/>` +
                  `${d.artifact_count} artifacts<br/>` +
                  `<span style="color:#8b8fa3">${d.takeaway ? d.takeaway.slice(0, 100) + "..." : ""}</span>`,
              );
          })
          .on("mouseleave", function () {
            tooltip.style("opacity", 0);
          });
      }
    }

    drawContent(xScale);

    // Y-axis labels (outside clip, so they don't move with zoom)
    for (let idx = 0; idx < sorted.length; idx++) {
      const c = sorted[idx];
      const y = idx * (bandHeight + gap);
      g.append("text")
        .attr("x", -8)
        .attr("y", y + bandHeight / 2)
        .attr("dy", "0.35em")
        .attr("text-anchor", "end")
        .style("fill", "#e1e4ed")
        .style("font-size", "11px")
        .style("cursor", "pointer")
        .text((c.label || "Cluster").slice(0, 20))
        .on("click", () => onClusterClick(c.id));
    }

    // Zoom behavior — horizontal only
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 50])
      .translateExtent([[0, 0], [width, height]])
      .extent([[margin.left, margin.top], [width - margin.right, height - margin.bottom]])
      .on("zoom", (event) => {
        const newX = event.transform.rescaleX(xScaleOrig);
        xScale.domain(newX.domain());
        xAxisG.call(xAxis);
        xAxisG.selectAll("text").style("fill", "#8b8fa3").style("font-size", "13px");
        drawContent(newX);
        setIsZoomed(event.transform.k !== 1 || event.transform.x !== 0);
      });

    svg.call(zoom);
    zoomRef.current = zoom;

  }, [clusters, weekBins, selectedClusterId, onClusterClick, chartHeight]);

  const zoomIn = useCallback(() => {
    if (svgRef.current && zoomRef.current) {
      d3.select(svgRef.current).transition().duration(300)
        .call(zoomRef.current.scaleBy, 2);
    }
  }, []);
  const zoomOut = useCallback(() => {
    if (svgRef.current && zoomRef.current) {
      d3.select(svgRef.current).transition().duration(300)
        .call(zoomRef.current.scaleBy, 0.5);
    }
  }, []);

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%", height: "100%", overflow: "auto" }}>
      <ZoomControls isZoomed={isZoomed} onZoomIn={zoomIn} onZoomOut={zoomOut} onReset={resetZoom} />
      <svg ref={svgRef} style={{ cursor: "grab" }} />
    </div>
  );
}
