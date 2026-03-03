import { useState, useEffect } from "react";
import { listAnnotations, createAnnotation } from "../api/annotations";
import type { Annotation } from "../types";

interface AnnotationFormProps {
  artifactId: string;
}

export default function AnnotationForm({ artifactId }: AnnotationFormProps) {
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [tag, setTag] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const refresh = () => {
    listAnnotations(artifactId).then(setAnnotations).catch(console.error);
  };

  useEffect(refresh, [artifactId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tag && !comment) return;

    setSubmitting(true);
    try {
      await createAnnotation(artifactId, {
        tag: tag || undefined,
        comment: comment || undefined,
      });
      setTag("");
      setComment("");
      refresh();
    } catch (err) {
      console.error("Failed to create annotation:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "8px 10px",
    borderRadius: 6,
    border: "1px solid var(--border)",
    backgroundColor: "var(--bg)",
    color: "var(--text)",
    fontSize: "0.8125rem",
    outline: "none",
  };

  return (
    <div style={{ borderTop: "1px solid var(--border)", padding: 16 }}>
      <h4 style={{ fontSize: "0.8125rem", fontWeight: 500, marginBottom: 8, color: "var(--text-muted)" }}>
        Annotations
      </h4>

      {annotations.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
          {annotations.map((ann) => (
            <div
              key={ann.id}
              style={{
                padding: 8,
                borderRadius: 6,
                backgroundColor: "var(--surface)",
                fontSize: "0.8125rem",
              }}
            >
              {ann.tag && (
                <span
                  style={{
                    display: "inline-block",
                    backgroundColor: "var(--accent)",
                    color: "white",
                    padding: "1px 8px",
                    borderRadius: 4,
                    fontSize: "0.6875rem",
                    fontWeight: 600,
                    marginRight: 8,
                    marginBottom: 4,
                  }}
                >
                  {ann.tag}
                </span>
              )}
              {ann.comment && <p style={{ margin: 0, color: "var(--text)" }}>{ann.comment}</p>}
              <p style={{ margin: "4px 0 0", fontSize: "0.6875rem", color: "var(--text-muted)" }}>
                {new Date(ann.created_at).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <input
          type="text"
          placeholder="Tag (e.g. important, review)"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          style={inputStyle}
        />
        <textarea
          placeholder="Comment..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={2}
          style={{ ...inputStyle, resize: "vertical" }}
        />
        <button
          type="submit"
          disabled={submitting || (!tag && !comment)}
          style={{
            padding: "6px 12px",
            borderRadius: 6,
            border: "none",
            backgroundColor: submitting || (!tag && !comment) ? "var(--border)" : "var(--accent)",
            color: submitting || (!tag && !comment) ? "var(--text-muted)" : "white",
            fontSize: "0.8125rem",
            fontWeight: 500,
            cursor: submitting || (!tag && !comment) ? "not-allowed" : "pointer",
          }}
        >
          {submitting ? "Saving..." : "Add Annotation"}
        </button>
      </form>
    </div>
  );
}
