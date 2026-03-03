import { useState, useCallback } from "react";

export default function DropZone() {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    // Upload handling implemented in Phase 1
    const files = Array.from(e.dataTransfer.files);
    console.log("Dropped files:", files.map((f) => f.name));
  }, []);

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{
        border: `2px dashed ${isDragging ? "var(--accent)" : "var(--border)"}`,
        borderRadius: 8,
        padding: 24,
        textAlign: "center",
        cursor: "pointer",
        transition: "border-color 0.2s",
        backgroundColor: isDragging ? "rgba(108, 99, 255, 0.05)" : "transparent",
      }}
    >
      <p style={{ color: "var(--text-muted)", fontSize: "0.875rem" }}>
        Drop PDFs, images, or text files here
      </p>
    </div>
  );
}
