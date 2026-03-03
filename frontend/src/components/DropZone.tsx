import { useState, useCallback, useRef } from "react";
import { uploadArtifact } from "../api/artifacts";

interface DropZoneProps {
  onUploadComplete?: () => void;
}

export default function DropZone({ onUploadComplete }: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadCount, setUploadCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadFiles = useCallback(
    async (files: File[]) => {
      setUploading(true);
      setTotalCount(files.length);
      setUploadCount(0);

      for (const file of files) {
        try {
          await uploadArtifact(file);
          setUploadCount((prev) => prev + 1);
        } catch (err) {
          console.error(`Failed to upload ${file.name}:`, err);
        }
      }

      setUploading(false);
      onUploadComplete?.();
    },
    [onUploadComplete]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) uploadFiles(files);
    },
    [uploadFiles]
  );

  const handleClick = () => fileInputRef.current?.click();

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      if (files.length > 0) uploadFiles(files);
      e.target.value = "";
    },
    [uploadFiles]
  );

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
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
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.txt,.md,.csv,.json,.yaml,.yml"
        onChange={handleFileSelect}
        style={{ display: "none" }}
      />
      {uploading ? (
        <p style={{ color: "var(--accent)", fontSize: "0.875rem" }}>
          Uploading {uploadCount}/{totalCount}...
        </p>
      ) : (
        <p style={{ color: "var(--text-muted)", fontSize: "0.875rem" }}>
          Drop PDFs, images, or text files here
          <br />
          <span style={{ fontSize: "0.75rem" }}>or click to browse</span>
        </p>
      )}
    </div>
  );
}
