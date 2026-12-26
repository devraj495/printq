import { useEffect, useState } from "react";
import { api } from "../services/api.js";
import Shell from "../components/Shell.jsx";
import { OpenBadge } from "./Landing.jsx";
import Queue from "../components/Queue.jsx";

export default function AdminApp({ user, logout }) {
  const [shops, setShops] = useState([]);
  const [error, setError] = useState("");
  const [news, setNews] = useState("");

  const load = () => api("/shops").then(setShops, (err) => setError(err.message));
  useEffect(() => { load(); }, []);

  async function addShop(event) {
    event.preventDefault();
    const form = event.target;
    const body = Object.fromEntries(new FormData(form));
    body.bwPrice = Number(body.bwPrice);
    body.colourPrice = Number(body.colourPrice);
    setError("");
    setNews("");
    try {
      const shop = await api("/admin/shops", { method: "POST", body });
      setNews(`${shop.name} (${shop.code}) was added. The shopkeeper can log in now.`);
      form.reset();
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Shell user={user} logout={logout} links={[["/app", "Shops"]]} error={error} news={news}
      onCloseError={() => setError("")} onCloseNews={() => setNews("")}>

      <section>
        <h1>Shops ({shops.length})</h1>
        <ul className="shops">
          {shops.map((shop) => (
            <li key={shop._id}>
              <div className="shopname">
                <span className="code">{shop.code}</span>
                <div><h3>{shop.name}</h3><p className="muted">Block {shop.block}</p></div>
              </div>
              <Queue shop={shop} />
              <OpenBadge shop={shop} />
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Add a shop</h2>
        <form className="settings" onSubmit={addShop}>
          <label>Shop name<input name="name" required maxLength={60} /></label>
          <label>Block<input name="block" required maxLength={10} /></label>
          <label>Shop code, like 34A<input name="code" required pattern="[A-Za-z0-9]{2,6}" title="2 to 6 letters or numbers" /></label>
          <label>Black and white, ₹ per page<input name="bwPrice" type="number" min="1" max="1000" required /></label>
          <label>Colour, ₹ per page<input name="colourPrice" type="number" min="1" max="1000" required /></label>
          <label>Shopkeeper email<input name="email" type="email" required autoComplete="off" /></label>
          <label>Shopkeeper password<input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" /></label>
          <button>Add shop</button>
        </form>
      </section>
    </Shell>
  );
}
