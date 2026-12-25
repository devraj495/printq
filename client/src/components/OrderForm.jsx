import { useState } from "react";
import { api } from "../services/api.js";
import Notice from "./Notice.jsx";

const MAX_MB = 10;

export default function OrderForm({ shop, onPlaced }) {
  const [colour, setColour] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.target);
    if (form.get("file").size > MAX_MB * 1024 * 1024) {
      return setError(`PDF must be ${MAX_MB} MB or smaller`); // saves a slow upload; the backend checks too
    }
    form.set("shopId", shop._id);
    form.set("colour", colour);
    setError("");
    setBusy(true); // a second click cannot send a second order
    try {
      onPlaced(await api("/orders", { method: "POST", body: form }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="orderform" onSubmit={submit}>
      <Notice>{error}</Notice>
      <label className="wide">PDF, up to {MAX_MB} MB<input name="file" type="file" accept="application/pdf" required /></label>
      <label>Copies<input name="copies" type="number" min="1" max="50" defaultValue="1" required /></label>
      <label>
        Print
        <select value={colour ? "colour" : "bw"} onChange={(e) => setColour(e.target.value === "colour")}>
          <option value="bw">Black and white</option>
          <option value="colour">Colour</option>
        </select>
      </label>
      <label>
        Sides
        <select name="sides">
          <option value="single">Single</option>
          <option value="double">Double</option>
        </select>
      </label>
      <p className="muted wide">
        We count the pages for you. Price = pages × copies × ₹{colour ? shop.colourPrice : shop.bwPrice}.
      </p>
      <button disabled={busy}>{busy ? "Sending your PDF…" : "Place order"}</button>
    </form>
  );
}
