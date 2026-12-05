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
  const [checking, setChecking] = useState(false);
  const [delivery, setDelivery] = useState(null);
  const [lastId, setLastId] = useState(() => { try { return sessionStorage.getItem(`dairyflow_last_report_email:${month}`) || pendingId(month); } catch { return pendingId(month); } });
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
      setLastId(requestId.current);
      try { sessionStorage.setItem(`dairyflow_last_report_email:${month}`, requestId.current); } catch { /* Optional storage. */ }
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

  async function checkDelivery(scheduled = false) {
    if (checking || !validMonth(month)) return;
    setChecking(true); setError("");
    const [year, number] = month.split("-");
    try {
      const suffix = !scheduled && lastId ? `?request_id=${encodeURIComponent(lastId)}` : "";
      const result = await apiRequest(`/api/report-email/status/${year}/${Number(number)}${suffix}`, { cache: "no-store" });
      if (result?.month !== month || !Array.isArray(result.events)) throw new Error("The server did not return valid delivery details.");
      if (mounted.current) setDelivery({ ...result, scheduled });
    } catch (failure) { if (mounted.current) setError(failure.message); }
    finally { if (mounted.current) setChecking(false); }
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
    <div className="flex flex-wrap gap-4 mt-4">
      {lastId && <button type="button" disabled={sending || checking} onClick={() => checkDelivery()} className="underline">Check test delivery</button>}
      <button type="button" disabled={sending || checking || !validMonth(month)} onClick={() => checkDelivery(true)} className="underline">Check scheduled report</button>
    </div>
    {checking && <p role="status" className="mt-3">Checking email delivery…</p>}
    {delivery && <div role="status" className="mt-4 rounded-xl border p-3">
      <p className="font-semibold">{delivery.scheduled ? "Scheduled report" : "Test report"} · {delivery.month}</p>
      <p>Send status: {delivery.send_status}. Delivery status: {delivery.provider_status}.</p>
      {delivery.provider_status === "delivered" && <p>Brevo reports delivery to the recipient's mail server. Check the inbox and Spam folder for the attachment.</p>}
      {delivery.provider_status === "unavailable" && <p>Delivery details could not be checked. Review Brevo history and API permissions.</p>}
      {delivery.scheduled && <p>Scheduled for {new Date(delivery.scheduled_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST. Reports delayed by downtime are checked again after restart.</p>}
      {delivery.events.map((event, index) => <p key={index} className="text-sm">{event.event}{event.reason ? `: ${event.reason}` : ""}</p>)}
    </div>}
    {message && <p role="status" className="mt-3">{message}</p>}
    {error && <p role="alert" className="mt-3">{error}</p>}
  </section>;
}
