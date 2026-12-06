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

  async function eraseAll() {
    if (busy !== null) return;
    setBusy("all");
    setError("");
    setNotice("");
    try {
      const rows = await apiRequest("/api/customers?inactive=true", { cache: "no-store" });
      setBuyers(rows);
      if (!rows.length) { setNotice("No inactive buyers to delete."); return; }
      if (!window.confirm(`Permanently delete all ${rows.length} inactive buyers and ALL their attendance and deliveries? Active buyers and staff expenses will stay. Monthly report totals will change. This cannot be undone. Previously downloaded or emailed reports will not change.`)) return;
      const result = await apiRequest("/api/customers/purge-inactive", {
        method: "POST",
        body: JSON.stringify({ confirm: "DELETE INACTIVE BUYERS", customer_ids: rows.map(row => row.id) }),
      });
      setBuyers([]);
      setNotice(`${result.deleted_count} inactive buyers and all their saved deliveries permanently deleted. Reopen Reports to see updated totals.`);
    } catch (e) { setError(e.message); }
    finally { setBusy(null); }
  }

  return <section className="mt-8 rounded-2xl border p-5">
    <button type="button" className="font-semibold underline" aria-expanded={open} onClick={() => setOpen(value => !value)}>Inactive buyers and permanent deletion</button>
    <p className="my-3">Delete inactive buyers and all their saved attendance and deliveries. Active buyers stay. Report totals will change.</p>
    <button type="button" disabled={busy !== null} onClick={eraseAll} className="rounded-lg bg-red-700 px-4 py-3 text-white font-semibold disabled:opacity-50">{busy !== null ? "Deleting inactive buyers…" : "Delete all inactive buyers"}</button>
    {notice && <p role="status" className="mt-3">{notice}</p>}
    {error && <p role="alert" className="mt-3">{error} <button className="underline" onClick={() => setRevision(value => value + 1)}>Refresh list</button></p>}
    {open && <>
      <p className="my-3">Inactive buyers are hidden from Home. Their saved deliveries remain in reports. Permanently delete only test or incorrect records: this erases all their history and changes report totals.</p>
      {loading ? <p role="status">Loading inactive buyers…</p> : buyers.length === 0 ? <p>No inactive buyers.</p> : <ul>
        {buyers.map(buyer => <li key={buyer.id} className="flex flex-wrap items-center justify-between gap-3 border-t py-4">
          <span>{buyer.name} · {buyer.phone} · Inactive</span>

        </li>)}
      </ul>}
    </>}
  </section>;
}
