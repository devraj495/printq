import { time } from "../services/format.js";

const words = {
  "Awaiting payment": "Order placed, waiting for payment",
  Pending: "In the shop's queue",
  Printing: "Printing started",
  Ready: "Ready to collect",
  Collected: "Collected",
  "Not collected": "Not collected",
  Cancelled: "Cancelled",
  Rejected: "Rejected by the shop",
};
const path = ["Pending", "Printing", "Ready", "Collected"];

// Finished steps show their time. Steps that are still ahead are pale.
export default function Timeline({ order }) {
  const history = order.history?.length ? order.history : [{ status: order.status, at: order.createdAt }];
  const at = path.indexOf(order.status);
  const ahead = order.status === "Awaiting payment" ? path : at >= 0 ? path.slice(at + 1) : [];

  return (
    <ol className="timeline">
      {history.map((step, i) => (
        <li key={i} className={i === history.length - 1 ? "done now" : "done"}>
          <strong>{words[step.status]}</strong>
          <span className="muted">{time(step.at)}</span>
          {order.reason && i === history.length - 1 && <span>{order.reason}</span>}
        </li>
      ))}
      {ahead.map((status) => <li key={status}><span className="muted">{words[status]}</span></li>)}
    </ol>
  );
}
