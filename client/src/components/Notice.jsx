// A message the screen reader also reads out. type is "error" or "good".
export default function Notice({ type = "error", children, onClose }) {
  if (!children) return null;
  return (
    <div className={`notice ${type}`} role={type === "error" ? "alert" : "status"}>
      <span>{children}</span>
      {onClose && <button className="quiet" onClick={onClose}>Close</button>}
    </div>
  );
}
