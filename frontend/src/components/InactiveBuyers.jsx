import { useEffect, useState } from "react";
import { apiRequest } from "../api/dairyApi.js";

export default function InactiveBuyers({ refreshKey }) {
  const [open, setOpen] = useState(false);
  const [buyers, setBuyers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError("");
    apiRequest("/api/customers?inactive=true", { cache: "no-store" })
      .then(rows => { if (active) setBuyers(rows); })
      .catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, refreshKey, revision]);

  async function erase(buyer) {
    if (busy !== null) return;
    const name = window.prompt(`Permanently delete ${buyer.name} and ALL their attendance and deliveries? Monthly report totals will change. This cannot be undone. Previously downloaded or emailed reports will not change.\n\nType the buyer's exact name to confirm:`);
    if (name === null) return;
    if (name !== buyer.name) { setError("Name did not match. Nothing was deleted."); return; }
    setBusy(buyer.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/customers/${buyer.id}/permanent`, { method: "DELETE", body: JSON.stringify({ confirm_name: name }) });
      setBuyers(rows => rows.filter(row => row.id !== buyer.id));
      setNotice("Buyer and saved deliveries permanently deleted. Newly opened reports will use the updated totals.");
    } catch (e) { setError(e.message); }
    finally { setBusy(null); }
  }

  return <section className="mt-8 rounded-2xl border p-5">
    <button type="button" className="font-semibold underline" aria-expanded={open} onClick={() => setOpen(value => !value)}>Inactive buyers and permanent deletion</button>
    {open && <>
      <p className="my-3">Inactive buyers are hidden from Home. Their saved deliveries remain in reports. Permanently delete only test or incorrect records: this erases all their history and changes report totals.</p>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error} <button className="underline" onClick={() => setRevision(value => value + 1)}>Refresh list</button></p>}
      {loading ? <p role="status">Loading inactive buyers…</p> : buyers.length === 0 ? <p>No inactive buyers.</p> : <ul>
        {buyers.map(buyer => <li key={buyer.id} className="flex flex-wrap items-center justify-between gap-3 border-t py-4">
          <span>{buyer.name} · {buyer.phone} · Inactive</span>
          <button type="button" disabled={busy !== null} onClick={() => erase(buyer)} className="rounded-lg bg-red-100 px-3 py-2 text-red-800 font-semibold disabled:opacity-50">{busy === buyer.id ? "Deleting…" : "Permanently delete records"}</button>
        </li>)}
      </ul>}
    </>}
  </section>;
}
