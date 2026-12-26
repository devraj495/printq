import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useSearchParams } from "react-router-dom";
import { api } from "./services/api.js";
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import StudentApp from "./pages/student/StudentApp.jsx";
import ShopApp from "./pages/shop/ShopApp.jsx";
import AdminApp from "./pages/AdminApp.jsx";

const apps = { student: StudentApp, shopkeeper: ShopApp, admin: AdminApp };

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

  // The backend checks the role again on every request. This only picks the screens.
  const RoleApp = user && apps[user.role];
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing user={user} />} />
        <Route path="/login" element={user ? <AfterLogin /> : <Login onLogin={setUser} />} />
        <Route path="/app/*" element={user ? <RoleApp user={user} setUser={setUser} logout={logout} /> : <AskLogin />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

// Sends a visitor to the login page and remembers the page they wanted.
function AskLogin() {
  const { pathname, search } = useLocation();
  return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
}

// After login, opens the remembered page. Only our own /app pages are allowed,
// so a bad link cannot use our login page to send someone to another website.
function AfterLogin() {
  const [params] = useSearchParams();
  const next = params.get("next") || "";
  return <Navigate to={/^\/app(\/|\?|$)/.test(next) ? next : "/app"} replace />;
}
