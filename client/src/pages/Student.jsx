import { useState } from "react";
import { api } from "../services/api.js";
import { useLive } from "../services/useLive.js";
import { payForOrder } from "../services/pay.js";
import Notice from "../components/Notice.jsx";
import Status from "../components/Status.jsx";
import Queue from "../components/Queue.jsx";
import OrderForm from "../components/OrderForm.jsx";

const current = ["Awaiting payment", "Pending", "Printing", "Ready"];

const messages = {
  Printing: (o) => `${o.token} is printing now.`,
  Ready: (o) => `${o.token} is ready. Go and collect it.`,
  Rejected: (o) => `${o.token} was rejected: ${o.reason}`,
  Cancelled: (o) => (o.reason ? `${o.token} was cancelled: ${o.reason}` : ""),
};

export default function Student() {
  const [shops, setShops] = useState(null);
  const [orders, setOrders] = useState(null); // null = still loading
  const [chosen, setChosen] = useState(null); // the shop whose form is open
  const [error, setError] = useState("");
  const [news, setNews] = useState("");

  async function load() {
    try {
      const [newShops, newOrders] = await Promise.all([api("/shops"), api("/orders/my")]);
      setShops(newShops);
      setOrders(newOrders);
    } catch (err) {
      setError(err.message);
    }
  }

  const online = useLive(
    {
      "shop:changed": load,
      "order:status": (order) => {
        setNews(messages[order.status]?.(order) || "");
        load();
      },
    },
    load // the first load, and again after a lost connection
  );

  async function pay(id) {
    setError("");
    try {
      if (await payForOrder(id)) setNews("Payment received. Your order is in the queue.");
    } catch (err) {
      setError(err.message);
    }
    load();
  }

  async function cancel(order) {
    setError("");
    try {
      await api(`/orders/${order._id}/cancel`, { method: "PATCH" });
      setNews(`${order.token} was cancelled.`);
    } catch (err) {
      setError(err.message);
    }
    load();
  }

  function placed(order) {
    setChosen(null);
    setNews(`Order placed. Your token is ${order.token}.`);
    load();
    if (order.status === "Awaiting payment") pay(order.id);
  }

  const active = (orders || []).filter((o) => current.includes(o.status));
  const old = (orders || []).filter((o) => !current.includes(o.status));

  return (
    <>
      {!online && <Notice>You are offline. Reconnecting…</Notice>}
      <Notice onClose={() => setError("")}>{error}</Notice>
      <Notice type="good" onClose={() => setNews("")}>{news}</Notice>

      {active.length > 0 && (
        <section>
          <h2>Your orders</h2>
          <div className="slips">
            {active.map((o) => (
              <article className="slip" key={o._id}>
                <div className="sliptop">
                  <span className="token">{o.token}</span>
                  <Status value={o.status} />
                </div>
                <p className="where">{o.shopId.name}, Block {o.shopId.block}</p>
                <p className="file">{o.fileName}</p>
                <p>{describe(o)}</p>
                {o.status === "Pending" && (
                  <p className="ahead">{o.ahead === 0 ? "You are next." : `${o.ahead} before you.`}</p>
                )}
                <div className="row">
                  <strong>₹{o.price}</strong>
                  <span className="muted">{o.paymentStatus === "paid" ? "Paid" : o.razorpayOrderId ? "Not paid yet" : "Pay at the counter"}</span>
                </div>
                {(o.status === "Awaiting payment" || o.status === "Pending") && (
                  <div className="row">
                    {o.status === "Awaiting payment" && <button onClick={() => pay(o._id)}>Pay ₹{o.price}</button>}
                    <button className="quiet" onClick={() => cancel(o)}>Cancel order</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {orders?.length === 0 && (
        <section className="empty">
          <img src="/images/empty.jpg" alt="" width="900" height="675" />
          <div>
            <h1>No orders yet</h1>
            <p>Choose a shop below and send your first PDF. Your token will appear here.</p>
          </div>
        </section>
      )}

      <section>
        <h2>Choose a shop</h2>
        {!shops && <p className="muted">Loading shops…</p>}
        {shops?.length === 0 && <p className="muted">No shops yet. An admin needs to add one.</p>}
        <ul className="shops">
          {shops?.map((shop) => {
            const full = shop.activeOrders >= shop.orderLimit;
            const available = shop.isOpen && !full;
            return (
              <li key={shop._id} className={available ? "" : "off"}>
                <div className="shopname">
                  <span className="code">{shop.code}</span>
                  <div>
                    <h3>{shop.name}</h3>
                    <p className="muted">Block {shop.block}. ₹{shop.bwPrice} black and white, ₹{shop.colourPrice} colour, per page</p>
                  </div>
                </div>
                <Queue shop={shop} />
                <button disabled={!available} onClick={() => setChosen(chosen === shop._id ? null : shop._id)}>
                  {!shop.isOpen ? "Closed" : full ? "Full" : chosen === shop._id ? "Close form" : "Print here"}
                </button>
                {chosen === shop._id && available && <OrderForm shop={shop} onPlaced={placed} />}
              </li>
            );
          })}
        </ul>
      </section>

      {old.length > 0 && (
        <section>
          <h2>Past orders</h2>
          <ul className="past">
            {old.map((o) => (
              <li key={o._id}>
                <span className="code">{o.token}</span>
                <span className="file">{o.fileName}</span>
                <span className="muted">{describe(o)}</span>
                <span>₹{o.price}{o.paymentStatus.startsWith("refund") && ` (${o.paymentStatus})`}</span>
                <Status value={o.status} />
                {o.reason && <span className="muted reason">{o.reason}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function describe(o) {
  const pages = `${o.pages} ${o.pages === 1 ? "page" : "pages"}`;
  const copies = `${o.copies} ${o.copies === 1 ? "copy" : "copies"}`;
  return `${pages}, ${copies}, ${o.colour ? "colour" : "black and white"}, ${o.sides}-sided`;
}
