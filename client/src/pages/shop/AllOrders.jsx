import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { api } from "../../services/api.js";
import { describe, payLabel, rupees, time } from "../../services/format.js";
import Status from "../../components/Status.jsx";

const statuses = ["Pending", "Printing", "Ready", "Collected", "Not collected", "Rejected", "Cancelled"];

export default function AllOrders() {
  const { orders: queue, setError } = useOutletContext();
  const [filter, setFilter] = useState({ status: "", search: "", page: 1 });
  const [data, setData] = useState(null);

  useEffect(() => {
    let old = false; // ignore a slow reply after the filter has changed again
    api(`/orders/shop?${new URLSearchParams(filter)}`).then(
      (result) => !old && setData(result),
      (err) => !old && setError(err.message)
    );
    return () => { old = true; };
  }, [filter, queue, setError]); // "queue" changes after every live update

  return (
    <section>
      <h1>All orders</h1>
      <div className="filters">
        <label>Status
          <select value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value, page: 1 })}>
            <option value="">All</option>
            {statuses.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Token<input type="search" placeholder="34A-001" value={filter.search} onChange={(e) => setFilter({ ...filter, search: e.target.value, page: 1 })} /></label>
      </div>

      {data?.total === 0 && <p className="muted">No orders match.</p>}
      <ul className="past">
        {data?.orders.map((o) => (
          <li key={o._id}>
            <span className="code">{o.token}</span>
            <span>{o.studentId?.name}<br /><span className="muted">{time(o.createdAt)}</span></span>
            <span className="muted">{describe(o)}{o.note && `. Message: ${o.note}`}{o.reason && `. Reason: ${o.reason}`}</span>
            <span>{rupees(o.price)}<br /><span className="muted">{payLabel(o)}</span></span>
            <Status value={o.status} />
          </li>
        ))}
      </ul>

      {data?.pages > 1 && (
        <div className="row pager">
          <button className="quiet" disabled={data.page === 1} onClick={() => setFilter({ ...filter, page: data.page - 1 })}>Newer</button>
          <span>Page {data.page} of {data.pages}</span>
          <button className="quiet" disabled={data.page === data.pages} onClick={() => setFilter({ ...filter, page: data.page + 1 })}>Older</button>
        </div>
      )}
    </section>
  );
}
