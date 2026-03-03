import { useEffect, useRef } from "react";
import * as d3 from "d3";
import type { TimelineCluster } from "../types";

interface TimelineProps {
  clusters: TimelineCluster[];
  onClusterClick: (clusterId: string) => void;
  selectedClusterId?: string | null;
}

const COLORS = [
  "#6c63ff", "#22c55e", "#f59e0b", "#ef4444", "#3b82f6",
  "#ec4899", "#14b8a6", "#f97316", "#8b5cf6", "#06b6d4",
];

export default function Timeline({ clusters, onClusterClick, selectedClusterId }: TimelineProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current || clusters.length === 0) return;

    const container = containerRef.current;
    const width = container.clientWidth;
    const height = 160;
    const margin = { top: 20, right: 20, bottom: 40, left: 20 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();
    svg.attr("width", width).attr("height", height);

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    // Parse dates
    const parseDate = (d: string | null) => (d ? new Date(d) : null);
    const validClusters = clusters.filter((c) => c.time_start && c.time_end);

    if (validClusters.length === 0) return;

    const allDates = validClusters.flatMap((c) => [parseDate(c.time_start)!, parseDate(c.time_end)!]);
    const timeExtent = d3.extent(allDates) as [Date, Date];

    // Add padding
    const padding = (timeExtent[1].getTime() - timeExtent[0].getTime()) * 0.05;
    const xScale = d3
      .scaleTime()
      .domain([new Date(timeExtent[0].getTime() - padding), new Date(timeExtent[1].getTime() + padding)])
      .range([0, innerWidth]);

    // Time axis
    g.append("g")
      .attr("transform", `translate(0,${innerHeight})`)
      .call(d3.axisBottom(xScale).ticks(6).tickFormat(d3.timeFormat("%b %Y") as any))
      .selectAll("text")
      .style("fill", "#8b8fa3")
      .style("font-size", "10px");

    g.selectAll("line, path").style("stroke", "#2a2d3a");

    // Cluster bands
    const bandHeight = Math.min(40, innerHeight / 2);
    const bandY = (innerHeight - bandHeight) / 2;

    g.selectAll("rect.cluster")
      .data(validClusters)
      .enter()
      .append("rect")
      .attr("class", "cluster")
      .attr("x", (d) => xScale(parseDate(d.time_start)!))
      .attr("y", bandY)
      .attr("width", (d) => Math.max(4, xScale(parseDate(d.time_end)!) - xScale(parseDate(d.time_start)!)))
      .attr("height", bandHeight)
      .attr("rx", 4)
      .attr("fill", (_, i) => COLORS[i % COLORS.length])
      .attr("opacity", (d) => (d.id === selectedClusterId ? 1 : 0.7))
      .attr("stroke", (d) => (d.id === selectedClusterId ? "white" : "none"))
      .attr("stroke-width", 2)
      .style("cursor", "pointer")
      .on("click", (_, d) => onClusterClick(d.id))
      .on("mouseover", function () {
        d3.select(this).attr("opacity", 1);
      })
      .on("mouseout", function (_, d) {
        d3.select(this).attr("opacity", d.id === selectedClusterId ? 1 : 0.7);
      });

    // Labels on bands
    g.selectAll("text.label")
      .data(validClusters)
      .enter()
      .append("text")
      .attr("class", "label")
      .attr("x", (d) => {
        const x1 = xScale(parseDate(d.time_start)!);
        const x2 = xScale(parseDate(d.time_end)!);
        return (x1 + x2) / 2;
      })
      .attr("y", bandY + bandHeight / 2)
      .attr("dy", "0.35em")
      .attr("text-anchor", "middle")
      .style("fill", "white")
      .style("font-size", "11px")
      .style("font-weight", "500")
      .style("pointer-events", "none")
      .text((d) => {
        const w = Math.max(4, xScale(parseDate(d.time_end)!) - xScale(parseDate(d.time_start)!));
        if (w < 40) return "";
        return d.artifact_count + " files";
      });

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
      .style("font-size", "12px")
      .style("color", "#e1e4ed")
      .style("pointer-events", "none")
      .style("opacity", 0)
      .style("z-index", 10);

    g.selectAll("rect.cluster")
      .on("mousemove", function (event, d: any) {
        tooltip
          .style("opacity", 1)
          .style("left", event.offsetX + 10 + "px")
          .style("top", event.offsetY - 10 + "px")
          .html(
            `<strong>${d.label || "Cluster"}</strong><br/>` +
              `${d.artifact_count} artifacts<br/>` +
              `<span style="color:#8b8fa3">${d.takeaway ? d.takeaway.slice(0, 100) + "..." : ""}</span>`
          );
      })
      .on("mouseleave", function () {
        tooltip.style("opacity", 0);
      });
  }, [clusters, selectedClusterId, onClusterClick]);

  if (clusters.length === 0) {
    return (
      <div style={{ padding: 24, color: "var(--text-muted)", textAlign: "center" }}>
        No clusters yet. Upload artifacts and click Process.
      </div>
    );
  }

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%" }}>
      <svg ref={svgRef} />
    </div>
  );
}
