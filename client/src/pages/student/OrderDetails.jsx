import { Link, useOutletContext, useParams } from "react-router-dom";
import { rupees, time } from "../../services/format.js";
import OrderSlip from "../../components/OrderSlip.jsx";
import Timeline from "../../components/Timeline.jsx";

export default function OrderDetails() {
  const { orders } = useOutletContext();
  const { id } = useParams();
  const order = orders.find((o) => o._id === id);
  if (!order) return <p>We could not find that order. <Link to="/app/orders">See all your orders</Link></p>;

  const extra = order.finishingPrice || 0;
  return (
    <>
      <div className="row between">
        <h1>Order {order.token}</h1>
        <Link className="button quiet" to={`/app/new?again=${order._id}`}>Order again</Link>
      </div>
      <div className="two">
        <div className="slips one"><OrderSlip order={order} /></div>
        <section className="panel">
          <h2>Progress</h2>
          <Timeline order={order} />
        </section>
      </div>
      <section className="panel">
        <h2>Price</h2>
        <table><tbody>
          <tr><th scope="row">Printing</th><td>{rupees(order.price - extra)}</td></tr>
          {extra > 0 && <tr><th scope="row">{order.finishing === "spiral" ? "Spiral binding" : "Lamination"}</th><td>{rupees(extra)}</td></tr>}
          <tr className="total"><th scope="row">Total</th><td>{rupees(order.price)}</td></tr>
        </tbody></table>
        {order.paidAt && <p className="muted">Paid on {time(order.paidAt)}</p>}
      </section>
    </>
  );
}
