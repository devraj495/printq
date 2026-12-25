import { useState } from "react";
import { api } from "../services/api.js";
import { useLive } from "../services/useLive.js";
import Notice from "../components/Notice.jsx";
import Status from "../components/Status.jsx";
import Queue from "../components/Queue.jsx";

export default function Shopkeeper() {
  const [shop, setShop] = useState(null);
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");
  const [news, setNews] = useState("");

  async function load() {
    try {
      const [newShop, newOrders] = await Promise.all([api("/shops/mine"), api("/orders/queue")]);
      setShop(newShop);
      setOrders(newOrders);
    } catch (err) {
      setError(err.message);
    }
  }

  const online = useLive(
    {
      "order:new": ({ token }) => { setNews(`New order ${token}`); load(); },
      "order:status": load,
      "shop:changed": load,
    },
    load
  );

  // runs one action, shows any error, then loads the newest data
  async function run(action) {
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err.message);
    }
    load();
  }

  const setStatus = (order, status, reason) =>
    run(() => api(`/orders/${order._id}/status`, { method: "PATCH", body: { status, reason } }));

  async function openPdf(order) {
    // open the tab during the click, or the browser blocks it as a pop-up
    const tab = window.open("", "_blank");
    await run(async () => {
      try {
        const { url } = await api(`/orders/${order._id}/file`);
        if (tab) tab.location = url;
        else window.location = url;
      } catch (err) {
        tab?.close();
        throw err;
      }
      if (order.status === "Pending") {
        await api(`/orders/${order._id}/status`, { method: "PATCH", body: { status: "Printing" } });
      }
    });
  }

  function saveSettings(event) {
    event.preventDefault();
    const form = new FormData(event.target);
    const body = Object.fromEntries([...form].map(([key, value]) => [key, Number(value)]));
    run(async () => {
      await api("/shops/mine", { method: "PATCH", body });
      setNews("Settings saved.");
    });
  }

  if (!shop) return error ? <Notice>{error}</Notice> : <p className="muted">Loading your shop…</p>;

  const waiting = orders.filter((o) => o.status !== "Ready");
  const ready = orders.filter((o) => o.status === "Ready");
  const props = { setStatus, openPdf };

  return (
    <>
      {!online && <Notice>You are offline. Reconnecting…</Notice>}
      <Notice onClose={() => setError("")}>{error}</Notice>
      <Notice type="good" onClose={() => setNews("")}>{news}</Notice>

      <section className="shophead">
        <div>
          <h1>{shop.name}</h1>
          <p className="muted">Shop {shop.code}, Block {shop.block}</p>
        </div>
        <Queue shop={shop} />
        <button
          className={shop.isOpen ? "quiet" : ""}
          onClick={() => run(() => api("/shops/mine", { method: "PATCH", body: { isOpen: !shop.isOpen } }))}
        >
          {shop.isOpen ? "Close shop" : "Open shop"}
        </button>
      </section>
      {!shop.isOpen && <Notice>Your shop is closed. Students cannot send new orders.</Notice>}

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

      <section>
        <h2>Settings</h2>
        {/* the key makes the form show new values after they are saved */}
        <form className="settings" key={`${shop.bwPrice}-${shop.colourPrice}-${shop.orderLimit}`} onSubmit={saveSettings}>
          <label>Black and white, ₹ per page<input name="bwPrice" type="number" min="1" max="1000" defaultValue={shop.bwPrice} required /></label>
          <label>Colour, ₹ per page<input name="colourPrice" type="number" min="1" max="1000" defaultValue={shop.colourPrice} required /></label>
          <label>Most orders in the queue<input name="orderLimit" type="number" min="1" max="200" defaultValue={shop.orderLimit} required /></label>
          <button>Save settings</button>
        </form>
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
        <strong>{order.pages} {order.pages === 1 ? "page" : "pages"} × {order.copies}</strong>
        <span>{order.colour ? "Colour" : "Black and white"}, {order.sides}-sided</span>
        <span className="muted">{order.studentId?.name}, {order.fileName}</span>
      </div>
      <div className="jobpay">
        <strong>₹{order.price}</strong>
        <span className="muted">{paid ? "Paid online" : "Collect cash"}</span>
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
