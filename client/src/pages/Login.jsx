import { useState } from "react";
import { api } from "../services/api.js";
import Notice from "../components/Notice.jsx";

const steps = [
  { image: "step-upload", title: "Send your PDF", text: "Choose a shop, copies and colour. We count the pages." },
  { image: "step-token", title: "Get a token", text: "See your place in the queue, live on your phone." },
  { image: "step-collect", title: "Collect your print", text: "Go to the shop when your order says Ready." },
];

export default function Login({ onLogin }) {
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault(); // stop the browser from reloading the page
    const form = Object.fromEntries(new FormData(event.target));
    setError("");
    setBusy(true);
    try {
      if (isNew) await api("/auth/register", { method: "POST", body: form });
      onLogin(await api("/auth/login", { method: "POST", body: form }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <section className="intro">
        <span className="logo">PrintQ</span>
        <h1>Skip the print shop line</h1>
        <p>Send your PDF, get a token, and go only when your print is ready.</p>
      </section>

      <form onSubmit={submit}>
        <h2>{isNew ? "Create a student account" : "Log in"}</h2>
        <Notice>{error}</Notice>
        {isNew && (
          <label>Name<input name="name" autoComplete="name" required maxLength={80} /></label>
        )}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>
          Password
          <input name="password" type="password" required minLength={8} maxLength={72}
            autoComplete={isNew ? "new-password" : "current-password"} />
        </label>
        <button disabled={busy}>{busy ? "Please wait…" : isNew ? "Create account" : "Log in"}</button>
        <button type="button" className="quiet" onClick={() => { setIsNew(!isNew); setError(""); }}>
          {isNew ? "I already have an account" : "I'm a new student"}
        </button>
      </form>

      <ol className="steps">
        {steps.map((step) => (
          <li key={step.image}>
            <img src={`/images/${step.image}.jpg`} alt="" width="900" height="675" />
            <h2>{step.title}</h2>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
