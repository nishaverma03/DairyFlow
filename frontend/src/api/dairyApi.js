const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ||
  (["localhost", "127.0.0.1"].includes(window.location.hostname)
    ? "http://127.0.0.1:8000"
    : "https://dairyflow-production-379c683e.up.railway.app");

let managerKey = "";

export async function apiRequest(endpoint, options = {}) {
  if (!managerKey) {
    const entered = window.prompt("Enter your DairyFlow manager key to access saved records.");
    if (!entered?.trim()) {
      throw new Error("A manager key is required to access saved records.");
    }
    managerKey = entered.trim();
  }

  const response = await fetch(`${API_BASE_URL.replace(/\/$/, "")}${endpoint}`, {
    ...options,
    headers: {
      ...options.headers,
      "Content-Type": "application/json",
      Authorization: `Bearer ${managerKey}`,
    },
  });

  if (response.status === 401) {
    managerKey = "";
    throw new Error("The manager key was rejected. Try again with the key configured in Railway.");
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(typeof error.detail === "string" ? error.detail : `Request failed (${response.status})`);
  }
  return response.status === 204 ? null : response.json();
}
