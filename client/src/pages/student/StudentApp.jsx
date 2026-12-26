import { useState } from "react";
import { Navigate, Outlet, Route, Routes, useNavigate } from "react-router-dom";
import { api } from "../../services/api.js";
import { useLive } from "../../services/useLive.js";
import { payForOrder } from "../../services/pay.js";
import Shell from "../../components/Shell.jsx";
import Overview from "./Overview.jsx";
import NewOrder from "./NewOrder.jsx";
import Orders from "./Orders.jsx";
import OrderDetails from "./OrderDetails.jsx";
import Profile from "../Profile.jsx";

const links = [
  ["/app", "Overview"],
  ["/app/new", "New order"],
  ["/app/orders", "My orders"],
  ["/app/profile", "My account"],
];

const messages = {
  Printing: (o) => `${o.token} is printing now.`,
  Ready: (o) => `${o.token} is ready. Go and collect it.`,
  Rejected: (o) => `${o.token} was rejected: ${o.reason}`,
  Cancelled: (o) => (o.reason ? `${o.token} was cancelled: ${o.reason}` : ""),
};

// Loads the shops and orders once and shares them with every page through <Outlet context>.
export default function StudentApp({ user, setUser, logout }) {
  const [shops, setShops] = useState(null);
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  const [news, setNews] = useState("");
  const navigate = useNavigate();

  async function load() {
    try {
      const [newShops, newOrders] = await Promise.all([api("/shops"), api("/orders/my")]);
      setShops(newShops.filter((shop) => shop.bwPrice > 0)); // a new shop is hidden until it has prices
      setOrders(newOrders);
    } catch (err) {
      setError(err.message);
    }
  }

  const online = useLive(
    {
      "shop:changed": load,
      "order:status": (order) => {
        const message = messages[order.status]?.(order);
        if (message) setNews(message);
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

  async function placed(order) {
    setNews(`Order placed. Your token is ${order.token}.`);
    await load();
    navigate(`/app/orders/${order.id}`);
    if (order.status === "Awaiting payment") pay(order.id);
  }

  const shared = { shops, orders, pay, cancel, placed, setError, setNews, user, setUser };
  return (
    <Shell user={user} logout={logout} links={links} online={online} error={error} news={news}
      onCloseError={() => setError("")} onCloseNews={() => setNews("")}>
      <Routes>
        <Route element={shops && orders ? <Outlet context={shared} /> : <p className="muted">Loading your orders…</p>}>
          <Route index element={<Overview />} />
          <Route path="new" element={<NewOrder />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:id" element={<OrderDetails />} />
          <Route path="profile" element={<Profile />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Route>
      </Routes>
    </Shell>
  );
}
