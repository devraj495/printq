import { useOutletContext } from "react-router-dom";
import { api } from "../services/api.js";

export default function Profile() {
  const { user, setUser, setError, setNews } = useOutletContext();

  async function save(event) {
    event.preventDefault();
    setError("");
    try {
      setUser(await api("/auth/me", { method: "PATCH", body: Object.fromEntries(new FormData(event.target)) }));
      setNews("Your details were saved.");
    } catch (err) {
      setError(err.message);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    const form = event.target;
    setError("");
    try {
      await api("/auth/password", { method: "POST", body: Object.fromEntries(new FormData(form)) });
      setNews("Your password was changed.");
      form.reset();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <section>
        <h1>My account</h1>
        <p className="lead">{user.email}</p>
        <form className="settings" onSubmit={save}>
          <label>Name<input name="name" required maxLength={80} autoComplete="name" defaultValue={user.name} /></label>
          <label>Phone<input name="phone" type="tel" maxLength={20} autoComplete="tel" defaultValue={user.phone} /></label>
          {user.role === "student" && <label>College<input name="college" maxLength={100} defaultValue={user.college} /></label>}
          <button>Save details</button>
        </form>
      </section>
      <section>
        <h2>Change password</h2>
        <form className="settings" onSubmit={changePassword}>
          <label>Current password<input name="current" type="password" required autoComplete="current-password" /></label>
          <label>New password, 8 or more characters<input name="next" type="password" required minLength={8} maxLength={72} autoComplete="new-password" /></label>
          <button>Change password</button>
        </form>
      </section>
    </>
  );
}
