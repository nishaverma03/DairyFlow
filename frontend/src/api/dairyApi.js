
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  (
    ["localhost", "127.0.0.1"].includes(window.location.hostname)
      ? "http://127.0.0.1:8000"
      : window.location.hostname === "192.168.1.3"
        ? "http://192.168.1.3:8000"
        : "https://dairyflow-production-379c683e.up.railway.app"
  )
).replace(/\/$/, "");

const SESSION_KEY = "dairyflow_manager_session";
const CACHE_MS = 15000;
const cache = new Map();
const inFlight = new Map();
let revision = 0;

function invalidateRecords() {
  revision++;
  cache.clear();
  inFlight.clear();
}

export function savedSession() {
  try {
    const value = JSON.parse(localStorage.getItem(SESSION_KEY));

    if (value?.token && value.expires_at > Date.now()) {
      return value;
    }
  } catch {
    // An invalid session requires a new login.
  }

  localStorage.removeItem(SESSION_KEY);
  return null;
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  invalidateRecords();
  window.dispatchEvent(new Event("dairyflow-session"));
}

export async function signIn(email, password) {
  const response = await fetch(API_BASE_URL + "/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : "Unable to sign in."
    );
  }

  invalidateRecords();
  localStorage.setItem(SESSION_KEY, JSON.stringify(data));
  window.dispatchEvent(new Event("dairyflow-session"));
}

export async function signOut() {
  const session = savedSession();
  clearSession();

  if (session) {
    const response = await fetch(API_BASE_URL + "/api/session", {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${session.token}`,
      },
    });

    if (!response.ok) {
      throw new Error(
        "Signed out on this device. Server session revocation failed."
      );
    }
  }
}

export async function apiRequest(endpoint, options = {}) {
  const session = savedSession();

  if (!session) {
    clearSession();
    throw new Error("Your session expired. Please sign in again.");
  }

  const read = (options.method || "GET").toUpperCase() === "GET";
  const cacheable = read && options.cache !== "no-store";
  const key = session.token + endpoint;

  if (cacheable) {
    const saved = cache.get(key);

    if (saved && saved.until > Date.now()) {
      return saved.data;
    }

    if (inFlight.has(key)) {
      return inFlight.get(key);
    }
  } else if (!read) {
    invalidateRecords();
  }

  const startedAt = revision;

  const pending = (async () => {
    try {
      const response = await fetch(API_BASE_URL + endpoint, {
        ...options,
        headers: {
          ...options.headers,
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.token}`,
        },
      });

      if (response.status === 401) {
        clearSession();
        throw new Error("Your session expired. Please sign in again.");
      }

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));

        throw new Error(
          typeof error.detail === "string"
            ? error.detail
            : `Request failed (${response.status})`
        );
      }

      const data =
        response.status === 204 ? null : await response.json();

      if (cacheable && revision === startedAt) {
        cache.set(key, {
          data,
          until: Date.now() + CACHE_MS,
        });
      }

      return data;
    } finally {
      if (!read) {
        invalidateRecords();
      }
    }
  })();

  if (cacheable) {
    inFlight.set(key, pending);
  }

  try {
    return await pending;
  } finally {
    if (inFlight.get(key) === pending) {
      inFlight.delete(key);
    }
  }
}

export async function passwordRequest(action, body) {
  const response = await fetch(
    API_BASE_URL + "/api/password/" + action,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : "Unable to process this request. Please try again."
    );
  }

  if (action === "reset") {
    clearSession();
  }

  return data;
}
