import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { describe, payLabel } from "../../services/format.js";
import Status from "../../components/Status.jsx";
import QueueBar from "../../components/Queue.jsx";
import Notice from "../../components/Notice.jsx";
import { api } from "../../services/api.js";

export default function Queue() {
  const { shop, orders, run } = useOutletContext();

  const setStatus = (order, status, reason) =>
    run(() => api(`/orders/${order._id}/status`, { method: "PATCH", body: { status, reason } }));

  function openPdf(order) {
    window.open(`/api/orders/${order._id}/file`, "_blank"); // the backend checks the login and the shop
    if (order.status === "Pending") setStatus(order, "Printing");
  }

  const waiting = orders.filter((o) => o.status !== "Ready");
  const ready = orders.filter((o) => o.status === "Ready");
  const props = { setStatus, openPdf };

  return (
    <>
      <section className="shophead">
        <div>
          <h1>{shop.name}</h1>
          <p className="muted">Shop {shop.code}, Block {shop.block}</p>
        </div>
        <QueueBar shop={shop} />
        <button
          className={shop.isOpen ? "quiet" : ""}
          onClick={() => run(() => api("/shops/mine", { method: "PATCH", body: { isOpen: !shop.isOpen } }))}
        >
          {shop.isOpen ? "Close shop" : "Open shop"}
        </button>
      </section>
      {!shop.bwPrice && <Notice>Your shop has no prices yet. <Link to="/app/settings">Set your prices</Link>, then open the shop.</Notice>}
      {shop.bwPrice > 0 && !shop.isOpen && <Notice>Your shop is closed. Students cannot send new orders.</Notice>}

      <section>
        <h2>To print ({waiting.length})</h2>
        {waiting.length === 0 && <p className="muted">Nothing to print. New orders appear here by themselves.</p>}
        <ul className="jobs">{waiting.map((o) => <Job key={o._id} order={o} {...props} />)}</ul>
      </section>

      <section>
        <h2>Waiting for pickup ({ready.length})</h2>
        {ready.length === 0 && <p className="muted">No prints are waiting to be collected.</p>}
        <ul className="jobs">{ready.map((o) => <Job key={o._id} order={o} {...props} />)}</ul>
      </section>
    </>
  );
}

function Job({ order, setStatus, openPdf }) {
  const [rejecting, setRejecting] = useState(false);
  const paid = order.paymentStatus === "paid";

  return (
    <li>
      <span className="token">{order.token}</span>
      <div className="jobinfo">
        <strong>{describe(order)}</strong>
        <span className="muted">{order.studentId?.name}, {order.fileName}</span>
      </div>
      {order.note && <p className="note"><strong>Message:</strong> {order.note}</p>}
      <div className="jobpay">
        <strong>₹{order.price}</strong>
        <span className="muted">{payLabel(order)}</span>
      </div>
      <Status value={order.status} />

      <div className="row actions">
        {order.status === "Pending" && <button onClick={() => openPdf(order)}>Print</button>}
        {order.status === "Printing" && (
          <>
            <button onClick={() => setStatus(order, "Ready")}>Mark ready</button>
            <button className="quiet" onClick={() => openPdf(order)}>Open PDF again</button>
          </>
        )}
        {order.status === "Ready" && (
          <>
            <button onClick={() => setStatus(order, "Collected")}>{paid ? "Collected" : `Collected, ₹${order.price} received`}</button>
            <button className="quiet" onClick={() => setStatus(order, "Not collected")}>Not collected</button>
          </>
        )}
        {order.status !== "Ready" && !rejecting && (
          <button className="quiet" onClick={() => setRejecting(true)}>Reject</button>
        )}
      </div>

      {rejecting && (
        <form className="reject" onSubmit={(e) => { e.preventDefault(); setStatus(order, "Rejected", new FormData(e.target).get("reason")); }}>
          <label>Why? The student will see this.<input name="reason" required maxLength={200} autoFocus /></label>
          <button>Reject order</button>
          <button type="button" className="quiet" onClick={() => setRejecting(false)}>Keep order</button>
        </form>
      )}
    </li>
  );
}
