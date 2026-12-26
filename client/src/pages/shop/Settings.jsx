import { useOutletContext } from "react-router-dom";
import { api } from "../../services/api.js";

const prices = [
  ["bwPrice", "A4 black and white, a page", 1],
  ["colourPrice", "A4 colour, a page", 1],
  ["a3BwPrice", "A3 black and white, a page", 0],
  ["a3ColourPrice", "A3 colour, a page", 0],
  ["spiralPrice", "Spiral binding, a copy", 0],
  ["laminationPrice", "Lamination, a page", 0],
];

export default function Settings() {
  const { shop, run } = useOutletContext();

  function save(event, message) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.target));
    for (const input of event.target.querySelectorAll("[type=number]")) body[input.name] = Number(input.value);
    run(() => api("/shops/mine", { method: "PATCH", body }), message);
  }

  return (
    <>
      <section>
        <h1>Prices and shop</h1>
        <p className="lead">New prices apply to new orders. Orders already placed keep their price.</p>
        <form className="settings" onSubmit={(e) => save(e, "Prices saved.")}>
          {prices.map(([name, label, min]) => (
            <label key={name}>{label}, ₹<input name={name} type="number" min={min} max="1000" defaultValue={shop[name]} required /></label>
          ))}
          <label>Most orders in the queue<input name="orderLimit" type="number" min="1" max="200" defaultValue={shop.orderLimit} required /></label>
          <button>Save prices</button>
          <p className="muted wide">Enter 0 for A3, binding or lamination if you do not offer it.</p>
        </form>
      </section>

      <section>
        <h2>What students see</h2>
        <form className="settings" onSubmit={(e) => save(e, "Shop details saved.")}>
          <label>Opening hours<input name="hours" maxLength={60} placeholder="9 AM to 7 PM" defaultValue={shop.hours} /></label>
          <label>Phone<input name="phone" type="tel" maxLength={20} defaultValue={shop.phone} /></label>
          <label className="wide">About your shop<input name="description" maxLength={300} defaultValue={shop.description} /></label>
          <button>Save details</button>
        </form>
      </section>
    </>
  );
}
