import { useState } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { api } from "../../services/api.js";
import { useLive } from "../../services/useLive.js";
import Shell from "../../components/Shell.jsx";
import Queue from "./Queue.jsx";
import AllOrders from "./AllOrders.jsx";
import Sales from "./Sales.jsx";
import Settings from "./Settings.jsx";
import Profile from "../Profile.jsx";

const links = [
  ["/app", "Queue"],
  ["/app/orders", "All orders"],
  ["/app/sales", "Sales"],
  ["/app/settings", "Prices and shop"],
  ["/app/profile", "My account"],
];

// Loads the shop once and shares it with every page through <Outlet context>.
export default function ShopApp({ user, setUser, logout }) {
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
  async function run(action, message) {
    setError("");
    try {
      await action();
      if (message) setNews(message);
    } catch (err) {
      setError(err.message);
    }
    load();
  }

  const shared = { shop, orders, run, setError, setNews, user, setUser };
  return (
    <Shell user={user} logout={logout} links={links} online={online} error={error} news={news}
      onCloseError={() => setError("")} onCloseNews={() => setNews("")}>
      <Routes>
        <Route element={shop ? <Outlet context={shared} /> : <p className="muted">Loading your shop…</p>}>
          <Route index element={<Queue />} />
          <Route path="orders" element={<AllOrders />} />
          <Route path="sales" element={<Sales />} />
          <Route path="settings" element={<Settings />} />
          <Route path="profile" element={<Profile />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Route>
      </Routes>
    </Shell>
  );
}
