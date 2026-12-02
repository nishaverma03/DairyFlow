import { useRef, useState } from "react";
import { apiRequest } from "../api/dairyApi.js";

export default function TestReportEmail({ month }) {
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const requestId = useRef(null);
  const busy = useRef(false);

  async function sendTest() {
    if (busy.current || !month) return;
    if (!window.confirm(`Send the ${month} Excel report to the configured admin email?`)) return;
    busy.current = true;
    setSending(true);
    setMessage("");
    setError("");
    if (!requestId.current) requestId.current = crypto.randomUUID();
    const [year, number] = month.split("-");
    try {
      const result = await apiRequest("/api/report-email/test", {
        method: "POST",
        body: JSON.stringify({year: Number(year), month: Number(number), request_id: requestId.current}),
      });
      setMessage(`Brevo accepted the ${month} test report for ${result.recipient}. Check the inbox and Spam folder.`);
      requestId.current = null;
    } catch (failure) {
      setError(failure.message || "The test email could not be sent.");
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  return <section className="my-5 rounded-xl border border-green-300 p-4">
    <h3 className="font-semibold">Test monthly report email</h3>
    <p className="my-2 text-sm">Send the selected month's Excel report to the configured admin.</p>
    <button type="button" disabled={sending || !month} onClick={sendTest}
      className="rounded-xl bg-green-700 px-4 py-3 text-white disabled:opacity-60">
      {sending ? "Sending test report…" : "Send test report"}
    </button>
    {message && <p role="status" className="mt-3">{message}</p>}
    {error && <p role="alert" className="mt-3">{error}</p>}
  </section>;
}
