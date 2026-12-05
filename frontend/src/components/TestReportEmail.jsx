import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../api/dairyApi.js";

// Retain the same idempotency key across navigation and refresh in this tab.
// A lost response must not turn a retry into a second email.
const pendingRequests = new Map();
const storageKey = (month) => `dairyflow_test_report_request:${month}`;
const validMonth = (month) => /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(month) && Number(month.slice(0, 4)) > 0;

function pendingId(month) {
  try {
    const saved = sessionStorage.getItem(storageKey(month));
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(saved || "")) {
      return saved;
    }
  } catch { /* In-memory fallback when browser storage is unavailable. */ }
  return pendingRequests.get(month) || null;
}

function rememberId(month, id) {
  pendingRequests.set(month, id);
  try { sessionStorage.setItem(storageKey(month), id); } catch { /* Keep in memory. */ }
}

function forgetId(month) {
  pendingRequests.delete(month);
  try { sessionStorage.removeItem(storageKey(month)); } catch { /* Storage is optional. */ }
}

export default function TestReportEmail({ month }) {
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [restored] = useState(() => !!pendingId(month));
  const requestId = useRef(pendingId(month));
  const busy = useRef(false);
  const mounted = useRef(false);
  const controller = useRef(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controller.current?.abort();
    };
  }, []);

  async function sendTest() {
    if (busy.current || !validMonth(month)) return;
    const retrying = !!requestId.current;
    const question = retrying
      ? `Retry the ${month} report request using the same request ID? A previously accepted request will not send another email.`
      : `Send the ${month} Excel report to the configured admin email?`;
    if (!window.confirm(question)) return;
    busy.current = true;
    setSending(true);
    setMessage("");
    setError("");
    let timeout;
    let timedOut = false;
    try {
      if (!requestId.current) requestId.current = crypto.randomUUID();
      rememberId(month, requestId.current);
      controller.current = new AbortController();
      timeout = setTimeout(() => {
        timedOut = true;
        controller.current?.abort();
      }, 60000);
      const [year, number] = month.split("-");
      const result = await apiRequest("/api/report-email/test", {
        method: "POST",
        signal: controller.current.signal,
        body: JSON.stringify({ year: Number(year), month: Number(number), request_id: requestId.current }),
      });
      if (result?.status !== "accepted" || result.month !== month) {
        throw new Error("The server did not confirm acceptance. Check Brevo history before trying again.");
      }
      forgetId(month);
      requestId.current = null;
      if (mounted.current) {
        setMessage(`Brevo accepted the ${month} test report for ${result.recipient || "the configured admin email"}. Check the inbox and Spam folder. Acceptance does not guarantee inbox delivery.`);
      }
    } catch (failure) {
      if (mounted.current) {
        const networkFailure = timedOut || failure.name === "AbortError" || failure instanceof TypeError;
        setError(networkFailure
          ? "The connection was interrupted or timed out. The report may already have been sent. Check Brevo history, or retry here using the same request ID."
          : failure.message || "The test email could not be sent. Retry will use the same request ID.");
      }
    } finally {
      clearTimeout(timeout);
      controller.current = null;
      busy.current = false;
      if (mounted.current) setSending(false);
    }
  }

  return <section className="my-5 rounded-xl border border-green-300 p-4" aria-busy={sending}>
    <h3 className="font-semibold">Test monthly report email</h3>
    <p className="my-2 text-sm">Send the selected month's Excel report to the admin email configured in Railway.</p>
    {restored && !message && <p className="my-2 text-sm">A previous request may already have sent this report. Retrying here uses the same request ID to avoid another email.</p>}
    <button type="button" disabled={sending || !validMonth(month)} onClick={sendTest}
      className="rounded-xl bg-green-700 px-4 py-3 text-white disabled:opacity-60">
      {sending ? "Sending test report…" : "Send test report"}
    </button>
    {sending && <p role="status" className="mt-3">Sending the {month} Excel report. Please wait; clicking again will not send a second request.</p>}
    {message && <p role="status" className="mt-3">{message}</p>}
    {error && <p role="alert" className="mt-3">{error}</p>}
  </section>;
}
