import { useState, useCallback, useRef } from "react";
import { uploadArtifact } from "../api/artifacts";

interface DropZoneProps {
  onUploadComplete?: () => void;
}

const SUPPORTED_EXTENSIONS = new Set([
  ".pdf", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".tiff",
  ".txt", ".md", ".markdown", ".rst", ".csv", ".json", ".yaml", ".yml", ".toml",
]);

function isSupportedFile(name: string): boolean {
  const ext = name.slice(name.lastIndexOf(".")).toLowerCase();
  return SUPPORTED_EXTENSIONS.has(ext);
}

async function readEntryRecursively(entry: FileSystemEntry): Promise<File[]> {
  if (entry.isFile) {
    return new Promise((resolve) => {
      (entry as FileSystemFileEntry).file((file) => {
        if (isSupportedFile(file.name)) {
          resolve([file]);
        } else {
          resolve([]);
        }
      });
    });
  }

  if (entry.isDirectory) {
    const dirReader = (entry as FileSystemDirectoryEntry).createReader();
    const entries = await new Promise<FileSystemEntry[]>((resolve) => {
      const allEntries: FileSystemEntry[] = [];
      const readBatch = () => {
        dirReader.readEntries((batch) => {
          if (batch.length === 0) {
            resolve(allEntries);
          } else {
            allEntries.push(...batch);
            readBatch();
          }
        });
      };
      readBatch();
    });

    const files: File[] = [];
    for (const child of entries) {
      const childFiles = await readEntryRecursively(child);
      files.push(...childFiles);
    }
    return files;
  }

  return [];
}

async function getFilesFromDataTransfer(dataTransfer: DataTransfer): Promise<File[]> {
  const items = Array.from(dataTransfer.items);
  const entries = items
    .map((item) => item.webkitGetAsEntry?.())
    .filter((entry): entry is FileSystemEntry => entry !== null && entry !== undefined);

  // If we got entries (modern browsers), use recursive traversal
  if (entries.length > 0) {
    const allFiles: File[] = [];
    for (const entry of entries) {
      const files = await readEntryRecursively(entry);
      allFiles.push(...files);
    }
    return allFiles;
  }

  // Fallback: plain file list (no folder support)
  return Array.from(dataTransfer.files).filter((f) => isSupportedFile(f.name));
}

export default function DropZone({ onUploadComplete }: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadCount, setUploadCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const uploadFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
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
    async (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const files = await getFilesFromDataTransfer(e.dataTransfer);
      uploadFiles(files);
    },
    [uploadFiles]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []).filter((f) => isSupportedFile(f.name));
      if (files.length > 0) uploadFiles(files);
      e.target.value = "";
    },
    [uploadFiles]
  );

  const linkStyle: React.CSSProperties = {
    color: "var(--accent)",
    cursor: "pointer",
    textDecoration: "underline",
    background: "none",
    border: "none",
    fontSize: "0.75rem",
    padding: 0,
  };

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
      <input
        ref={folderInputRef}
        type="file"
        // @ts-expect-error webkitdirectory is non-standard but widely supported
        webkitdirectory=""
        onChange={handleFileSelect}
        style={{ display: "none" }}
      />
      {uploading ? (
        <p style={{ color: "var(--accent)", fontSize: "0.875rem" }}>
          Uploading {uploadCount}/{totalCount}...
        </p>
      ) : (
        <div>
          <p style={{ color: "var(--text-muted)", fontSize: "0.875rem", marginBottom: 8 }}>
            Drop files or folders here
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: 12 }}>
            <button onClick={() => fileInputRef.current?.click()} style={linkStyle}>
              browse files
            </button>
            <button onClick={() => folderInputRef.current?.click()} style={linkStyle}>
              browse folders
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
