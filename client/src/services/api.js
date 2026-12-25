// Every request to the backend goes through this function.
export async function api(path, { method = "GET", body } = {}) {
  const isForm = body instanceof FormData; // the browser sets the right header for files
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
      body: isForm ? body : body && JSON.stringify(body),
    });
  } catch {
    throw new Error("Cannot reach the server. Check your internet connection.");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== "/auth/login" && path !== "/auth/me") {
      window.dispatchEvent(new Event("logged-out")); // the 2-hour pass has ended
    }
    throw new Error(data.message || "Something went wrong. Please try again.");
  }
  return data;
}
