import { Link, NavLink } from "react-router-dom";
import Notice from "./Notice.jsx";

// The frame around every page after login: menu, name, messages and the page itself.
// links look like [["/app", "Overview"], ...]
export default function Shell({ user, logout, links, online = true, error, news, onCloseError, onCloseNews, children }) {
  return (
    <div className="shell">
      <aside>
        <Link to="/" className="logo">PrintQ</Link>
        <nav aria-label="Main">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === "/app"}>{label}</NavLink>
          ))}
        </nav>
        <div className="me">
          <span>{user.name}</span>
          <button className="quiet" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main>
        {!online && <Notice>You are offline. Reconnecting…</Notice>}
        <Notice onClose={onCloseError}>{error}</Notice>
        <Notice type="good" onClose={onCloseNews}>{news}</Notice>
        {children}
      </main>
    </div>
  );
}
