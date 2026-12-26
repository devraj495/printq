import { Link, useOutletContext } from "react-router-dom";
import { describe, payLabel, rupees } from "../services/format.js";
import Status from "./Status.jsx";

export default function OrderSlip({ order: o }) {
  const { pay, cancel } = useOutletContext();
  return (
    <article className="slip">
      <div className="sliptop">
        <Link className="token" to={`/app/orders/${o._id}`}>{o.token}</Link>
        <Status value={o.status} />
      </div>
      <p className="where">{o.shopId.name}, Block {o.shopId.block}</p>
      <p className="file">{o.fileName}</p>
      <p>{describe(o)}</p>
      {o.note && <p className="note"><strong>Your message:</strong> {o.note}</p>}
      {o.status === "Pending" && <p className="ahead">{o.ahead === 0 ? "You are next." : `${o.ahead} before you.`}</p>}
      <div className="row"><strong>{rupees(o.price)}</strong><span className="muted">{payLabel(o)}</span></div>
      {(o.status === "Awaiting payment" || o.status === "Pending") && (
        <div className="row">
          {o.status === "Awaiting payment" && <button onClick={() => pay(o._id)}>Pay {rupees(o.price)}</button>}
          <button className="quiet" onClick={() => cancel(o)}>Cancel order</button>
        </div>
      )}
    </article>
  );
}
