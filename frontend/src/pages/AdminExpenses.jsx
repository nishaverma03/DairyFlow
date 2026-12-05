import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../api/dairyApi.js";
import { localDay } from "../utils/dates.js";

const categories = ["Feed & Nutrition", "Vaccination & Medicines", "Staff Management", "Farm Inventory"];
const emptyForm = () => ({ category: categories[0], description: "", amount: "", expense_date: localDay(), payment_status: "Paid", paid_date: localDay() });
const money = value => `₹${Number(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function AdminExpenses({ setPage, bg, card, dark }) {
  const [records, setRecords] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [month, setMonth] = useState(localDay().slice(0, 7));
  const [category, setCategory] = useState("");
  const [retry, setRetry] = useState(0);
  const lock = useRef(false);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    let active = true;
    apiRequest("/api/expenses").then(data => {
      if (!Array.isArray(data)) throw new Error("Unable to read saved expenses.");
      if (active) setRecords(data);
    }).catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [retry]);

  function field(name, value) { setForm(previous => ({ ...previous, [name]: value })); }
  async function save(event) {
    event.preventDefault();
    if (lock.current || !records) return;
    if (!form.description.trim() || !/^\d+(?:\.\d{1,2})?$/.test(form.amount) || Number(form.amount) <= 0) {
      setError("Enter a description and an amount greater than zero with up to two decimal places."); return;
    }
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try {
      const payload = { ...form, description: form.description.trim(), paid_date: form.payment_status === "Paid" ? form.paid_date || null : null };
      const saved = await apiRequest(editingId ? `/api/expenses/${editingId}` : "/api/expenses", { method: editingId ? "PUT" : "POST", body: JSON.stringify(payload) });
      if (mounted.current) {
        setRecords(previous => editingId ? previous.map(row => row.id === editingId ? saved : row) : [saved, ...previous]);
        setForm(emptyForm()); setEditingId(null); setNotice("Expense saved. It is included in the report for its expense date.");
      }
    } catch (failure) {
      if (mounted.current) setError(failure instanceof TypeError ? "The connection was interrupted. Reload saved expenses before trying again; this entry may already have been saved." : failure.message || "The expense could not be saved.");
    } finally { lock.current = false; if (mounted.current) setBusy(false); }
  }
  async function remove(row) {
    if (lock.current || !window.confirm(`Delete the expense “${row.description}”? This also removes it from monthly reports.`)) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try {
      await apiRequest(`/api/expenses/${row.id}`, { method: "DELETE" });
      if (mounted.current) {
        setRecords(previous => previous.filter(item => item.id !== row.id));
        if (editingId === row.id) { setEditingId(null); setForm(emptyForm()); }
        setNotice("Expense deleted.");
      }
    } catch (failure) { if (mounted.current) setError(failure.message || "The expense could not be deleted."); }
    finally { lock.current = false; if (mounted.current) setBusy(false); }
  }
  function edit(row) {
    setForm({ category: row.category, description: row.description, amount: String(row.amount), expense_date: row.expense_date, payment_status: row.payment_status, paid_date: row.paid_date || "" });
    setEditingId(row.id); setNotice(""); setError(""); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  const visible = (records || []).filter(row => (!month || row.expense_date.startsWith(month)) && (!category || row.category === category));
  const total = visible.reduce((sum, row) => sum + Math.round(Number(row.amount) * 100), 0) / 100;
  const input = `block w-full mt-2 rounded-xl border px-3 py-3 ${dark ? "bg-gray-800 border-gray-600" : "bg-white border-gray-300"}`;
  return <div className={`max-w-6xl mx-auto px-4 py-8 ${bg}`}>
    <button onClick={() => setPage("Administration")} className="text-green-600 font-semibold mb-6">Back to Administration</button>
    <h1 className="text-3xl font-bold mb-3">Expense management</h1>
    <p className="mb-6">Record dairy costs here to include them in monthly reports. Saved expenses are available across your devices.</p>
    {error && <p role="alert" className="mb-4 text-red-600">{error} {!records && <button className="underline" onClick={() => { setError(""); setRetry(value => value + 1); }}>Retry loading</button>}</p>}
    {notice && <p role="status" className="mb-4 text-green-600">{notice}</p>}
    <form onSubmit={save} className={`rounded-2xl border p-5 mb-8 ${card}`}>
      <h2 className="text-xl font-bold mb-5">{editingId ? "Edit expense" : "Add expense"}</h2>
      <fieldset disabled={busy || !records}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <label>Expense category<select aria-label="Expense category" className={input} value={form.category} onChange={e => field("category", e.target.value)}>{categories.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
          <label>Description<input className={input} required maxLength={250} value={form.description} onChange={e => field("description", e.target.value)} placeholder="For example, cattle feed purchase" /></label>
          <label>Amount (INR)<input className={input} type="number" min="0.01" max="9999999999.99" step="0.01" required value={form.amount} onChange={e => field("amount", e.target.value)} /></label>
          <label>Expense date<input className={input} type="date" required value={form.expense_date} onChange={e => field("expense_date", e.target.value)} /></label>
          <label>Payment status<select aria-label="Payment status" className={input} value={form.payment_status} onChange={e => field("payment_status", e.target.value)}><option value="Paid">Paid</option><option value="Unpaid">Unpaid</option></select></label>
          {form.payment_status === "Paid" && <label>Paid date<input className={input} type="date" required value={form.paid_date} onChange={e => field("paid_date", e.target.value)} /></label>}
        </div>
        <div className="flex flex-wrap gap-4 mt-6">
          <button className="rounded-xl bg-green-700 text-white px-5 py-3 disabled:opacity-50" type="submit">{busy ? "Saving…" : editingId ? "Save expense changes" : "Save expense"}</button>
          {editingId && <button type="button" className="underline" onClick={() => { setForm(emptyForm()); setEditingId(null); }}>Cancel edit</button>}
        </div>
      </fieldset>
    </form>
    <section className={`rounded-2xl border p-5 ${card}`}>
      <h2 className="text-xl font-bold mb-4">Saved expenses</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
        <label>Expense month<input className={input} type="month" value={month} onChange={e => setMonth(e.target.value)} /></label>
        <label>Filter category<select aria-label="Filter category" className={input} value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{categories.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
      </div>
      <p className="font-semibold mb-4">Total expenses: {money(total)} <span className="font-normal text-sm">(includes paid and unpaid expenses)</span></p>
      {!records ? error ? <p>Saved expenses could not be loaded.</p> : <p role="status">Loading saved expenses…</p> : !visible.length ? <p>No expenses for this selection.</p> : <div className="overflow-x-auto"><table className="w-full text-left">
        <thead><tr>{["Date", "Category", "Description", "Amount", "Status", "Paid date", "Actions"].map(item => <th key={item} className="p-3">{item}</th>)}</tr></thead>
        <tbody>{visible.map(row => <tr key={row.id}><td className="p-3 whitespace-nowrap">{row.expense_date}</td><td className="p-3">{row.category}</td><td className="p-3 break-words">{row.description}</td><td className="p-3 whitespace-nowrap">{money(row.amount)}</td><td className="p-3">{row.payment_status}</td><td className="p-3 whitespace-nowrap">{row.paid_date || "—"}</td><td className="p-3"><button disabled={busy} onClick={() => edit(row)} className="text-green-600 underline mr-4">Edit</button><button disabled={busy} onClick={() => remove(row)} className="text-red-600 underline">Delete</button></td></tr>)}</tbody>
      </table></div>}
    </section>
  </div>;
}
