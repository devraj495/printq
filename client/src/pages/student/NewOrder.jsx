import { useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import Queue from "../../components/Queue.jsx";
import OrderForm from "../../components/OrderForm.jsx";

export default function NewOrder() {
  const { shops, orders, placed } = useOutletContext();
  const [params] = useSearchParams();
  const earlier = orders.find((o) => o._id === params.get("again")); // "Order again" fills in the old choices
  const [chosen, setChosen] = useState(earlier?.shopId._id || params.get("shop")); // "?shop=" comes from a card on the landing page

  return (
    <section>
      <h1>New order</h1>
      <p className="lead">{earlier ? "Your earlier choices are filled in. Add the PDF again, because we delete files after printing." : "Choose a shop, then add your PDF."}</p>
      {shops.length === 0 && <p className="muted">No shops yet. An admin needs to add one.</p>}
      <ul className="shops">
        {shops.map((shop) => {
          const full = shop.activeOrders >= shop.orderLimit;
          const available = shop.isOpen && !full;
          const open = chosen === shop._id && available;
          return (
            <li key={shop._id} className={available ? "" : "off"}>
              <div className="shopname">
                <span className="code">{shop.code}</span>
                <div>
                  <h3>{shop.name}</h3>
                  <p className="muted">Block {shop.block}{shop.hours && `, ${shop.hours}`}. ₹{shop.bwPrice} black and white, ₹{shop.colourPrice} colour, per page</p>
                  {shop.description && <p className="muted">{shop.description}</p>}
                </div>
              </div>
              <Queue shop={shop} />
              <button className={open ? "quiet" : ""} disabled={!available} onClick={() => setChosen(open ? null : shop._id)}>
                {!shop.isOpen ? "Closed" : full ? "Full" : open ? "Close form" : "Print here"}
              </button>
              {open && <OrderForm shop={shop} earlier={earlier} onPlaced={placed} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
