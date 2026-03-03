export default function ProcessingStatus() {
  return (
    <div
      style={{
        padding: 12,
        borderRadius: 8,
        backgroundColor: "var(--surface)",
        fontSize: "0.875rem",
        color: "var(--text-muted)",
      }}
    >
      No processing tasks running
    </div>
  );
}
