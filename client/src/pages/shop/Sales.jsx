import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { api } from "../../services/api.js";
import { count, rupees } from "../../services/format.js";
import Stat from "../../components/Stat.jsx";
import Bars from "../../components/Bars.jsx";

const ranges = [["7", "Last 7 days"], ["30", "Last 30 days"], ["12m", "Last 12 months"]];

export default function Sales() {
  const { orders, setError } = useOutletContext();
  const [range, setRange] = useState("7");
  const [data, setData] = useState(null);

  useEffect(() => {
    let old = false;
    api(`/shops/mine/sales?range=${range}`).then(
      (result) => !old && setData(result),
      (err) => !old && setError(err.message)
    );
    return () => { old = true; };
  }, [range, orders, setError]);

  if (!data) return <p className="muted">Working out your sales…</p>;
  const { today, totals, previous, series, breakdown, outcomes } = data;
  const parts = breakdown.filter((p) => p.amount > 0);
  const biggest = Math.max(...parts.map((p) => p.amount));

  return (
    <>
      <section>
        <div className="row between">
          <h1>Sales</h1>
          <a className="button quiet" href={`/api/shops/mine/sales.csv?range=${range}`}>Download for Excel</a>
        </div>
        <div className="tabs" role="group" aria-label="Time">
          {ranges.map(([value, label]) => (
            <button key={value} className="quiet" aria-pressed={range === value} onClick={() => setRange(value)}>{label}</button>
          ))}
        </div>
        <div className="stats">
          <Stat label="Today" value={rupees(today.sales)} note={count(today.orders, "paid order")} />
          <Stat label="Sales" value={rupees(totals.sales)} note={compare(totals.sales, previous?.sales)} />
          <Stat label="Paid orders" value={totals.orders} note={`${count(totals.pages, "page")} printed`} />
          <Stat label="Average order" value={rupees(totals.orders ? Math.round(totals.sales / totals.orders) : 0)} />
        </div>
      </section>

      <Bars title={range === "12m" ? "Sales by month" : "Sales by day"} rows={series.map((s) => ({
        key: s.key,
        label: label(s.key),
        value: s.sales,
        note: `${count(s.orders, "order")}, ${count(s.pages, "page")}`,
      }))} />

      <div className="two">
        <section className="panel">
          <h2>What sold</h2>
          {parts.length === 0 && <p className="muted">No paid orders in this time.</p>}
          <ul className="shares">
            {parts.map((p) => (
              <li key={p.name}>
                <span>{p.name}</span><strong>{rupees(p.amount)}</strong>
                <div className="track"><div className="fill blue" style={{ width: `${(p.amount / biggest) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel">
          <h2>What happened to orders</h2>
          {outcomes.length === 0 && <p className="muted">No orders in this time.</p>}
          <table><tbody>
            {outcomes.map((o) => <tr key={o.status}><th scope="row">{o.status}</th><td>{o.count}</td></tr>)}
          </tbody></table>
        </section>
      </div>
      <p className="muted">Only paid orders count as sales. Refunded orders are left out.</p>
    </>
  );
}

function compare(now, before) {
  if (before === undefined) return "";
  if (!before) return now ? "No sales in the time before" : "";
  const change = Math.round(((now - before) / before) * 100);
  return change === 0 ? "Same as the time before" : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than the time before`;
}

// "2026-12-26" becomes "26 Dec", and "2026-12" becomes "Dec"
function label(key) {
  const date = new Date(key.length === 7 ? `${key}-01T00:00:00` : `${key}T00:00:00`);
  return date.toLocaleDateString("en-IN", key.length === 7 ? { month: "short" } : { day: "numeric", month: "short" });
}
