import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../api/dairyApi.js";
import { localDay } from "../utils/dates.js";
import { useLanguage } from "../context/LanguageContext.jsx";

const sections = {
  FarmFeed: { kind: "feed", title: "Feed & Nutrition", storage: "dairyflow_feed_records", amount: "cost", date: "feedingDate", fields: [
    ["feedName", "Feed Name"], ["quantity", "Quantity (kg)", "number"], ["feedingDate", "Expense Date", "date"], ["cost", "Feed Cost (₹)", "money"], ["notes", "Notes", "text", true],
  ] },
  FarmMedicine: { kind: "medicine", title: "Vaccination & Medicines", storage: "dairyflow_medicine_records", amount: "cost", date: "dateGiven", fields: [
    ["medicine", "Medicine Name"], ["dateGiven", "Date Given", "date"], ["cost", "Medicine Cost (₹)", "money"], ["nextDose", "Next Dose Date", "date", true], ["vetName", "Veterinarian Name", "text", true], ["notes", "Notes", "text", true],
  ] },
  FarmInventory: { kind: "inventory", title: "Farm Inventory & Data", storage: "dairyflow_inventory_records", amount: "expense", date: "purchaseDate", fields: [
    ["itemName", "Item Name"], ["category", "Category", "text", true], ["quantity", "Available Quantity (kg)", "number", true], ["purchaseDate", "Purchase Date", "date"], ["expense", "Purchase Expense (₹)", "money"], ["supplier", "Supplier Name", "text", true],
  ] },
};
const money = amount => `₹${Number(amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function payload(config, value) {
  const fields = Object.fromEntries(config.fields.map(([name, , type, optional]) => {
    const raw = value[name];
    if (optional && (type === "date" || type === "number")) return [name, raw === "" || raw == null ? null : raw];
    return [name, raw ?? ""];
  }));
  if (config.kind !== "medicine") fields.unit = value.unit || "kg";
  return fields;
}

function readBackup(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(parsed)) throw new Error("Device records are not a list.");
    return { rows: parsed, error: "" };
  } catch { return { rows: [], error: "Unable to read device records. The original browser data has not been changed." }; }
}

export default function FarmExpenses({ page, setPage, bg, card, dark }) {
  const { t } = useLanguage();
  const config = sections[page];
  const [rows, setRows] = useState(null);
  const [form, setForm] = useState({ [config.date]: localDay() });
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [month, setMonth] = useState(localDay().slice(0, 7));
  const [retry, setRetry] = useState(0);
  const [backup] = useState(() => readBackup(config.storage));
  const lock = useRef(false);
  const requestId = useRef(null);
  useEffect(() => {
    let active = true;
    apiRequest(`/api/farm/${config.kind}`, { cache: "no-store" })
      .then(data => { if (active) setRows(data); })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [config.kind, retry]);

  async function save(event) {
    event.preventDefault();
    if (lock.current || !rows) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    requestId.current ||= crypto.randomUUID();
    const id = editing || requestId.current;
    try {
      const saved = await apiRequest(`/api/farm/${config.kind}${editing ? `/${id}` : ""}`, {
        method: editing ? "PUT" : "POST", body: JSON.stringify({ id, data: payload(config, form) }),
      });
      setRows(current => editing ? current.map(row => row.id === id ? saved : row) : [saved, ...current.filter(row => row.id !== id)]);
      setForm({ [config.date]: localDay() }); setShowForm(false); setEditing(null); requestId.current = null;
      setNotice("Record saved. Its cost is included in monthly reports and Excel automatically.");
    } catch (e) { setError(e instanceof TypeError ? "Connection interrupted. Reload records before retrying; this entry may already be saved." : e.message); }
    finally { lock.current = false; setBusy(false); }
  }

  async function remove(row) {
    if (lock.current || !window.confirm("Delete this record and its linked expense? Monthly expenses and profit will update.")) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try {
      await apiRequest(`/api/farm/${config.kind}/${encodeURIComponent(row.id)}`, { method: "DELETE" });
      setRows(current => current.filter(item => item.id !== row.id));
      if (editing === row.id) { setEditing(null); setShowForm(false); requestId.current = null; }
      setNotice("Record and linked expense deleted. Monthly report totals updated.");
    } catch (e) { setError(e.message); }
    finally { lock.current = false; setBusy(false); }
  }

  async function importDevice() {
    if (lock.current || !window.confirm(`Import ${backup.rows.length} device records and include their costs in reports? If you already entered these costs separately in Expense Management, review those entries first to avoid counting the same purchase twice. Existing imported records will be skipped. Your original device records will stay.`)) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try {
      if (backup.rows.some(row => !row.id)) throw new Error("A device record has no ID. Nothing was imported. Download the backup for review.");
      const result = await apiRequest(`/api/farm/${config.kind}/import`, { method: "POST", body: JSON.stringify({ records: backup.rows.map(row => ({ id: String(row.id), data: payload(config, row) })) }) });
      setNotice(`${result.imported} device records imported; ${result.skipped} previously imported records skipped. Costs are now included in reports.`);
      setRetry(value => value + 1);
    } catch (e) { setError(e.message); }
    finally { lock.current = false; setBusy(false); }
  }

  function downloadBackup() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup.rows, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = `DairyFlow-${config.kind}-device-backup.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const visible = (rows || []).filter(row => !month || row.data[config.date].startsWith(month));
  const total = visible.reduce((sum, row) => sum + Math.round(Number(row.data[config.amount]) * 100), 0) / 100;
  const input = `block w-full mt-2 rounded-xl border px-3 py-3 ${dark ? "bg-gray-800 border-gray-600" : "bg-white border-gray-300"}`;
  return <div className={`max-w-7xl mx-auto px-4 py-8 ${bg}`}>
    <button onClick={() => setPage("Administration")} className="text-green-600 font-semibold mb-6">Back to Administration</button>
    <h1 className="text-3xl font-bold">{t(config.title)}</h1>
    <p className="my-4">Saved across your devices. Each cost is included once in monthly expenses and deducted from milk sales to calculate net profit. These entries are recorded as paid on their expense date.</p>
    {error && <p role="alert" className="my-4 text-red-500">{error} <button onClick={() => { setError(""); setRetry(value => value + 1); }} className="underline">Reload records</button></p>}
    {notice && <p role="status" className="my-4 text-green-600">{notice}</p>}
    {backup.error && <p role="alert">{backup.error}</p>}
    {backup.rows.length > 0 && <section className={`border rounded-xl p-4 my-5 ${card}`}>
      <h2 className="font-bold">Existing device records ({backup.rows.length})</h2>
      <p className="my-2">Import once to include these older costs in reports. Importing again will skip the same records. Review any manually entered expenses first to avoid duplicate costs.</p>
      <button disabled={busy || !rows} onClick={importDevice} className="rounded-lg bg-green-700 text-white px-4 py-3 mr-3 disabled:opacity-50">Import device records</button>
      <button onClick={downloadBackup} className="underline">Download device backup</button>
    </section>}
    <div className="flex flex-wrap gap-4 items-end my-6">
      <label>Expense month<input type="month" value={month} onChange={e => setMonth(e.target.value)} className={input} /></label>
      <p className="p-3">Total expenses: <strong>{money(total)}</strong></p>
      <button disabled={busy || !rows} onClick={() => { setEditing(null); requestId.current = null; setForm({ [config.date]: localDay() }); setShowForm(value => !value); }} className="rounded-xl bg-green-700 text-white px-4 py-3 disabled:opacity-50">{showForm ? "Cancel" : "+ Add New Record"}</button>
      <button onClick={() => setPage("AdminReports")} className="underline text-green-600">View reports</button>
    </div>
    {showForm && <form onSubmit={save} className={`border rounded-2xl p-5 my-5 ${card}`}>
      <h2 className="text-xl font-bold mb-4">{editing ? "Edit record" : "Add record"}</h2>
      <fieldset disabled={busy} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {config.fields.map(([name, label, type, optional]) => <label key={name}>{name === "quantity" && form.unit && form.unit !== "kg" ? `${t("Quantity")} (${form.unit})` : t(label)}{optional ? ` (${t("Optional")})` : ""}
          <input className={input} type={type === "money" || type === "number" ? "number" : type || "text"} min={type === "money" || type === "number" ? "0" : undefined} step={type === "money" ? "0.01" : type === "number" ? "0.001" : undefined} maxLength={name === "notes" ? 1000 : name === "unit" ? 40 : 120} required={!optional} value={form[name] ?? ""} onChange={e => setForm(current => ({ ...current, [name]: e.target.value }))} />
        </label>)}
        <button className="rounded-xl bg-green-700 text-white px-4 py-3 sm:col-span-2" type="submit">{busy ? "Saving…" : "Save Record"}</button>
      </fieldset>
    </form>}
    {!rows ? <p role="status">Loading farm records…</p> : !visible.length ? <p>No records for this month.</p> : <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {visible.map(row => <article key={row.id} className={`border rounded-2xl p-5 ${card}`}>
        <h2 className="font-bold text-xl mb-3">{row.data[config.fields[0][0]]}</h2>
        {config.fields.slice(1).map(([name, label]) => <p key={name} className="my-2 break-words">{name === "quantity" && row.data.unit && row.data.unit !== "kg" ? `${t("Quantity")} (${row.data.unit})` : t(label)}: <strong>{name === config.amount ? money(row.data[name]) : row.data[name] ?? "—"}</strong></p>)}
        <div className="flex gap-4 mt-4"><button disabled={busy} onClick={() => { setForm(row.data); setEditing(row.id); setShowForm(true); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="underline text-green-600">Edit record</button>
          <button disabled={busy} onClick={() => remove(row)} className="underline text-red-500">Delete record</button></div>
      </article>)}
    </div>}
  </div>;
}
