import { useState } from "react";
import { api } from "../services/api.js";
import Notice from "./Notice.jsx";

const MAX_MB = 10;

export default function OrderForm({ shop, earlier, onPlaced }) {
  const [choice, setChoice] = useState({
    colour: String(earlier?.colour || false),
    paperSize: earlier?.paperSize || "A4",
    finishing: earlier?.finishing || "none",
  });
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const change = (event) => setChoice({ ...choice, [event.target.name]: event.target.value });
  const isColour = choice.colour === "true";
  const rate = choice.paperSize === "A3"
    ? (isColour ? shop.a3ColourPrice : shop.a3BwPrice)
    : (isColour ? shop.colourPrice : shop.bwPrice);

  async function submit(event) {
    event.preventDefault();
    if (file.size > MAX_MB * 1024 * 1024) {
      return setError(`PDF must be ${MAX_MB} MB or smaller`); // saves a slow upload; the backend checks too
    }
    const form = new FormData(event.target);
    form.set("shopId", shop._id);
    setError("");
    setBusy(true); // a second click cannot send a second order
    try {
      await onPlaced(await api("/orders", { method: "POST", body: form }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="orderform" onSubmit={submit}>
      <Notice>{error}</Notice>
      {/* the real file input covers the whole box, so dropping a file on it works */}
      <label className="drop wide">
        <strong>{file ? file.name : "Drop your PDF here, or click to choose"}</strong>
        <span className="muted">{file ? `${(file.size / 1024 / 1024).toFixed(1)} MB. Click to change it.` : `PDF, up to ${MAX_MB} MB`}</span>
        <input name="file" type="file" accept="application/pdf" required onChange={(e) => setFile(e.target.files[0] || null)} />
      </label>
      <label>Copies<input name="copies" type="number" min="1" max="50" defaultValue={earlier?.copies || 1} required /></label>
      <label>Print
        <select name="colour" value={choice.colour} onChange={change}>
          <option value="false">Black and white</option>
          <option value="true">Colour</option>
        </select>
      </label>
      <label>Sides
        <select name="sides" defaultValue={earlier?.sides}>
          <option value="single">Single</option>
          <option value="double">Double</option>
        </select>
      </label>
      <label>Paper
        <select name="paperSize" value={choice.paperSize} onChange={change}>
          <option>A4</option>
          <option>A3</option>
        </select>
      </label>
      <label>Finishing
        <select name="finishing" value={choice.finishing} onChange={change}>
          <option value="none">None</option>
          {shop.spiralPrice > 0 && <option value="spiral">Spiral binding</option>}
          {shop.laminationPrice > 0 && <option value="lamination">Lamination</option>}
        </select>
      </label>
      <label className="wide">Message to the shop (optional)
        <textarea name="note" rows="2" maxLength={300} defaultValue={earlier?.note} placeholder="For example: staple each copy, or bind on the left side" />
        <span className="muted">A message does not change the price. To print only some pages, upload a PDF with just those pages.</span>
      </label>
      <p className="muted wide">
        {rate
          ? <>We count the pages. Price = pages × copies × ₹{rate}
              {choice.finishing === "spiral" && ` + copies × ₹${shop.spiralPrice}`}
              {choice.finishing === "lamination" && ` + pages × copies × ₹${shop.laminationPrice}`}. You can cancel until printing starts.</>
          : "This shop does not offer that paper and print. Please choose another."}
      </p>
      <button disabled={busy || !rate}>{busy ? "Sending your PDF…" : "Place order"}</button>
    </form>
  );
}
