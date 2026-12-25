import { useEffect, useState } from "react";
import { api } from "./services/api.js";
import Login from "./pages/Login.jsx";
import Student from "./pages/Student.jsx";
import Shopkeeper from "./pages/Shopkeeper.jsx";
import Admin from "./pages/Admin.jsx";

const screens = { student: Student, shopkeeper: Shopkeeper, admin: Admin };

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking, null = logged out

  useEffect(() => {
    api("/auth/me").then(setUser, () => setUser(null));
    const leave = () => setUser(null);
    window.addEventListener("logged-out", leave);
    return () => window.removeEventListener("logged-out", leave);
  }, []);

  async function logout() {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
  }

  if (user === undefined) return <p className="loading">Opening PrintQ…</p>;
  if (user === null) return <Login onLogin={setUser} />;

  // The backend checks the role again on every request. This only picks a screen.
  const Screen = screens[user.role];
  return (
    <>
      <header className="topbar">
        <span className="logo">PrintQ</span>
        <span className="who">{user.name}</span>
        <button className="quiet" onClick={logout}>Log out</button>
      </header>
      <main>
        <Screen user={user} />
      </main>
    </>
  );
}
