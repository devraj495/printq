import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api.js";
import Queue from "../components/Queue.jsx";
import Notice from "../components/Notice.jsx";

const steps = [
  { image: "step-upload", title: "Send your PDF", text: "Choose a shop, copies and colour. We count the pages and work out the price." },
  { image: "step-token", title: "Get a token", text: "See your place in the queue. It changes by itself while the shop prints." },
  { image: "step-collect", title: "Collect your print", text: "Go when your order says Ready. Show the token at the counter." },
];

const questions = [
  ["Which files can I print?", "PDF files up to 10 MB. Save a Word or PowerPoint file as a PDF first, so the pages look exactly as you made them."],
  ["How is the price worked out?", "Pages × copies × the shop's price for each page. Binding is added for each copy, and lamination for each page."],
  ["Why does a shop say Full?", "Each shop accepts a limited number of orders at a time, so nobody waits for hours. Choose another shop, or try again when a place opens."],
  ["Can I cancel?", "Yes, until the shop starts printing."],
  ["Who can see my file?", "Only the shop you choose. The file is deleted after you collect the print, or when the order is cancelled."],
];

export default function Landing({ user }) {
  const [shops, setShops] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api("/shops").then((all) => setShops(all.filter((s) => s.bwPrice > 0)), (err) => setError(err.message)); }, []);
  const start = user ? "/app" : "/login?new=1";

  return (
    <div className="landing">
      <header>
        <Link to="/" className="logo">PrintQ</Link>
        <nav aria-label="Main">
          <a href="#how">How it works</a>
          <a href="#shops">Shops</a>
          <a href="#questions">Questions</a>
        </nav>
        {!user && <Link className="button quiet" to="/login">Log in</Link>}
        <Link className="button" to={start}>{user ? "Open my page" : "Get started"}</Link>
      </header>

      <section className="hero">
        <div>
          <h1>Your documents.<br />Your prints.<br />No queue.</h1>
          <p>Send your PDF to a campus print shop, get a token, and go only when your print is ready.</p>
          <div className="row">
            <Link className="button" to={start}>Start printing</Link>
            <a className="button quiet" href="#shops">See the shops</a>
          </div>
        </div>
        <img src="/images/hero.jpg" alt="A printer and a stack of pages on a shop counter" width="1023" height="1280" />
      </section>

      <section id="how">
        <h2>How it works</h2>
        <ol className="steps">
          {steps.map((step) => (
            <li key={step.image}>
              <img src={`/images/${step.image}.jpg`} alt="" width="900" height="675" />
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="shops">
        <h2>Shops on campus</h2>
        <p className="lead">See how busy each one is right now.</p>
        <Notice>{error}</Notice>
        <ul className="shopcards">
          {shops?.map((shop) => (
            <li key={shop._id}>
              <div className="row between"><span className="code">{shop.code}</span><OpenBadge shop={shop} /></div>
              {/* the link covers the whole card; logged-out visitors are asked to log in first */}
              <h3><Link to={`/app/new?shop=${shop._id}`}>{shop.name}</Link></h3>
              <p className="muted">Block {shop.block}{shop.hours && `, ${shop.hours}`}</p>
              <Queue shop={shop} />
              <dl>
                <div><dt>Black and white</dt><dd>₹{shop.bwPrice} a page</dd></div>
                <div><dt>Colour</dt><dd>₹{shop.colourPrice} a page</dd></div>
                {shop.spiralPrice > 0 && <div><dt>Spiral binding</dt><dd>₹{shop.spiralPrice} a copy</dd></div>}
                {shop.laminationPrice > 0 && <div><dt>Lamination</dt><dd>₹{shop.laminationPrice} a page</dd></div>}
              </dl>
              <span className="go" aria-hidden="true">{shop.isOpen && shop.activeOrders < shop.orderLimit ? "Order here" : "See this shop"}</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="questions">
        <h2>Questions</h2>
        <div className="faq">
          {questions.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>

      <footer>
        <span className="logo">PrintQ</span>
        <p className="slogan">Print now. Collect later.</p>
        <Link className="button" to={start}>Start printing</Link>
        <nav aria-label="Footer">
          <a href="#how">How it works</a>
          <a href="#shops">Shops</a>
          <a href="#questions">Questions</a>
          <Link to="/login">Shop owner login</Link>
        </nav>
        <p>A student project that makes campus printing easier.</p>
      </footer>
    </div>
  );
}

export function OpenBadge({ shop }) {
  if (!shop.isOpen) return <span className="status">Closed</span>;
  if (shop.activeOrders >= shop.orderLimit) return <span className="status s-rejected">Full</span>;
  return <span className="status s-ready">Open</span>;
}
