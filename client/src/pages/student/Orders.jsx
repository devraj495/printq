import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { day, describe, payLabel, rupees } from "../../services/format.js";
import Status from "../../components/Status.jsx";
import { current } from "./Overview.jsx";

const groups = {
  All: () => true,
  Active: (o) => current.includes(o.status),
  Collected: (o) => o.status === "Collected",
  "Not completed": (o) => ["Cancelled", "Rejected", "Not collected"].includes(o.status),
};

export default function Orders() {
  const { orders } = useOutletContext();
  const [group, setGroup] = useState("All");
  const [search, setSearch] = useState("");

  const text = search.trim().toLowerCase();
  const shown = orders
    .filter(groups[group])
    .filter((o) => `${o.token} ${o.fileName} ${o.shopId.name}`.toLowerCase().includes(text));

  return (
    <section>
      <h1>My orders</h1>
      <div className="row between">
        <div className="tabs" role="group" aria-label="Show">
          {Object.keys(groups).map((name) => (
            <button key={name} className="quiet" aria-pressed={group === name} onClick={() => setGroup(name)}>
              {name} ({orders.filter(groups[name]).length})
            </button>
          ))}
        </div>
        <label className="search">Search<input type="search" placeholder="Token, file or shop" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      </div>
      {shown.length === 0 && <p className="muted">{orders.length ? "No orders match." : "You have no orders yet."}</p>}
      <ul className="past">
        {shown.map((o) => (
          <li key={o._id}>
            <Link className="code" to={`/app/orders/${o._id}`}>{o.token}</Link>
            <span className="twolines"><span className="file">{o.fileName}</span><span className="muted">{o.shopId.name}, {day(o.createdAt)}</span></span>
            <span className="muted">{describe(o)}</span>
            <span>{rupees(o.price)}<br /><span className="muted">{payLabel(o)}</span></span>
            <Status value={o.status} />
          </li>
        ))}
      </ul>
      {orders.length === 100 && <p className="muted">Showing your newest 100 orders.</p>}
    </section>
  );
}
