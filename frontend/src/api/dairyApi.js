const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ||
  (["localhost", "127.0.0.1"].includes(window.location.hostname)
    ? "http://127.0.0.1:8000"
    : "https://dairyflow-production-379c683e.up.railway.app")).replace(/\/$/, "");

const SESSION_KEY = "dairyflow_manager_session";
let pendingSession = null;

function savedSession() {
  try {
    const value = JSON.parse(localStorage.getItem(SESSION_KEY));
    if (value?.token && value.expires_at > Date.now()) return value;
  } catch { /* Missing or invalid sessions require sign-in. */ }
  localStorage.removeItem(SESSION_KEY);
  return null;
}

async function authenticate() {
  const saved = savedSession();
  if (saved) return saved.token;
  if (!pendingSession) {
    pendingSession = (async () => {
      const key = window.prompt("Enter your DairyFlow manager key. Stay signed in on this device for 7 days.");
      if (!key?.trim()) throw new Error("A manager key is required to access saved records.");
      const response = await fetch(API_BASE_URL + "/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: key.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Unable to sign in.");
      localStorage.setItem(SESSION_KEY, JSON.stringify(data));
      return data.token;
    })().finally(() => { pendingSession = null; });
  }
  return pendingSession;
}

export async function signOut() {
  const session = savedSession();
  localStorage.removeItem(SESSION_KEY);
  if (session) {
    const response = await fetch(API_BASE_URL + "/api/session", {
      method: "DELETE",
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (!response.ok) throw new Error("Signed out on this device. The server session could not be revoked.");
  }
}

export async function apiRequest(endpoint, options = {}) {
  const token = await authenticate();
  const response = await fetch(API_BASE_URL + endpoint, {
    ...options,
    headers: {
      ...options.headers,
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  if (response.status === 401) {
    localStorage.removeItem(SESSION_KEY);
    throw new Error("Your session expired. Try again to sign in.");
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(typeof error.detail === "string" ? error.detail : `Request failed (${response.status})`);
  }
  return response.status === 204 ? null : response.json();
}
