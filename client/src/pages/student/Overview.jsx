import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { api } from "../../services/api.js";
import { rupees } from "../../services/format.js";
import Stat from "../../components/Stat.jsx";
import Bars from "../../components/Bars.jsx";
import OrderSlip from "../../components/OrderSlip.jsx";

export const current = ["Awaiting payment", "Pending", "Printing", "Ready"];

export default function Overview() {
  const { user, orders, setError } = useOutletContext();
  const [summary, setSummary] = useState(null);

  // "orders" changes after every live update, so the numbers stay correct
  useEffect(() => { api("/orders/my/summary").then(setSummary, (err) => setError(err.message)); }, [orders, setError]);

  const active = orders.filter((o) => current.includes(o.status));
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <>
      <div className="row between">
        <h1>{greeting}, {user.name.split(" ")[0]}</h1>
        <Link className="button" to="/app/new">New order</Link>
      </div>

      {orders.length === 0 ? (
        <section className="empty">
          <img src="/images/empty.jpg" alt="" width="900" height="675" />
          <div>
            <h2>No orders yet</h2>
            <p>Send your first PDF. Your token will appear here.</p>
          </div>
        </section>
      ) : (
        <section>
          <h2>Active orders</h2>
          {active.length === 0 && <p className="muted">Nothing is printing right now.</p>}
          <div className="slips">{active.map((o) => <OrderSlip key={o._id} order={o} />)}</div>
        </section>
      )}

      {summary?.orders > 0 && (
        <>
          <section className="stats">
            <Stat label="All orders" value={summary.orders} />
            <Stat label="Collected" value={summary.collected} />
            <Stat label="Pages printed" value={summary.pages} />
            <Stat label="Money spent" value={rupees(summary.spent)} />
          </section>
          {summary.spent > 0 && (
            <Bars title="Your spending by month" rows={summary.months.map((m) => ({
              key: m.key,
              label: new Date(`${m.key}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short" }),
              value: m.amount,
            }))} />
          )}
        </>
      )}
    </>
  );
}
