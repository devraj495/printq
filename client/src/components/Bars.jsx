import { useState } from "react";
import { rupees } from "../services/format.js";

// A bar chart made with plain HTML. rows look like { key, label, value, note }.
// Each bar's height is its share of the biggest value.
export default function Bars({ title, rows }) {
  const [active, setActive] = useState(null);
  const [asTable, setAsTable] = useState(false);
  const top = niceTop(Math.max(...rows.map((r) => r.value)));
  const every = Math.ceil(rows.length / 8); // too many labels would overlap

  return (
    <section className="panel chart">
      <div className="chartname">
        <h2>{title}</h2>
        <button className="quiet small" onClick={() => setAsTable(!asTable)}>{asTable ? "Show chart" : "Show table"}</button>
      </div>

      {asTable ? (
        <table>
          <tbody>{rows.map((r) => <tr key={r.key}><th scope="row">{r.label}</th><td>{rupees(r.value)}</td><td className="muted">{r.note}</td></tr>)}</tbody>
        </table>
      ) : (
        <div className="plot" onMouseLeave={() => setActive(null)}>
          <span className="line" style={{ bottom: "100%" }}>{rupees(top)}</span>
          <span className="line" style={{ bottom: "50%" }}>{rupees(top / 2)}</span>
          {rows.map((r, i) => (
            <div className="slot" key={r.key} tabIndex={0} aria-label={`${r.label}: ${rupees(r.value)}. ${r.note || ""}`}
              onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
              <div className={active === i ? "bar on" : "bar"} style={{ height: `${(r.value / top) * 100}%` }} />
              {i % every === 0 && <span className="tick">{r.label}</span>}
              {active === i && (
                <div className={i > rows.length / 2 ? "tip left" : "tip"}><strong>{rupees(r.value)}</strong><span>{r.label}</span>{r.note && <span>{r.note}</span>}</div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// rounds 437 up to 600, so the lines show easy numbers
function niceTop(max) {
  if (max <= 10) return 10;
  const size = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 6, 8, 10].map((n) => n * size).find((n) => n >= max);
}
