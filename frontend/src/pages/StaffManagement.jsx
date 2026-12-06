import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../api/dairyApi.js";
import { localDay } from "../utils/dates.js";

const blankStaff = () => ({ id: crypto.randomUUID(), name: "", phone: "", duty: "", notes: "", salary: "", active: true });
const blankPayment = () => ({ id: crypto.randomUUID(), staff_id: "", amount: "", paid_date: localDay(), mode: "Cash", notes: "" });
const money = amount => `₹${Number(amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
function deviceRecords() {
  try {
    const staff = JSON.parse(localStorage.getItem("dairyflow_staff_records") || "[]");
    const payments = JSON.parse(localStorage.getItem("dairyflow_staff_salary_payments") || "[]");
    const salaries = JSON.parse(localStorage.getItem("dairyflow_staff_salary_months") || "{}");
    if (!Array.isArray(staff) || !Array.isArray(payments) || !salaries || Array.isArray(salaries) || typeof salaries !== "object") return null;
    return { staff, payments, salaries };
  } catch { return null; }
}
function importPayload(saved) {
  if (saved.staff.some(row => row.id == null || !String(row.name || "").trim()) || saved.payments.some(row => row.id == null || row.staffId == null)) {
    throw new Error("Some device records are incomplete. Download the device backup and review it before importing.");
  }
  const profiles = new Map(saved.staff.map(row => [String(row.id), { id: String(row.id), name: String(row.name || ""), phone: String(row.phone || ""), duty: String(row.duty || ""), notes: String(row.notes || ""), salary: String(row.salary), active: true }]));
  for (const row of saved.payments) {
    const id = String(row.staffId);
    if (!profiles.has(id)) profiles.set(id, { id, name: String(row.staffName || "Archived staff"), salary: String(row.salary), active: false });
  }
  return {
    staff: [...profiles.values()],
    payments: saved.payments.map(row => ({ id: String(row.id), staff_id: String(row.staffId), staff_name: row.staffName ? String(row.staffName) : undefined, month: row.salaryMonth, salary: String(row.salary), amount: String(row.amountPaid), paid_date: row.paymentDate, mode: row.paymentMode || "Cash", notes: String(row.notes || "") })),
    salaries: Object.entries(saved.salaries).map(([key, salary]) => { const index = key.lastIndexOf("_"); return { staff_id: key.slice(0, index), month: key.slice(index + 1), salary: String(salary) }; }).filter(row => profiles.has(row.staff_id)),
  };
}

export default function StaffManagement({ setPage, bg, card, dark }) {
  const [ledger, setLedger] = useState(null);
  const [profile, setProfile] = useState(blankStaff);
  const [editing, setEditing] = useState(false);
  const [payment, setPayment] = useState(blankPayment);
  const [editingPayment, setEditingPayment] = useState(false);
  const [month, setMonth] = useState(localDay().slice(0, 7));
  const [filter, setFilter] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);
  const [legacy] = useState(deviceRecords);
  const lock = useRef(false);
  useEffect(() => {
    let active = true;
    apiRequest("/api/staff").then(data => { if (active) setLedger(data); }).catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [retry]);
  const people = ledger?.staff || [];
  const payments = ledger?.payments || [];
  const salaryFor = member => Number(ledger?.salaries.find(row => row.staff_id === member.id && row.month === month)?.salary ?? member.salary);
  const paidFor = (id, exclude = "") => payments.filter(row => row.staff_id === id && row.month === month && row.id !== exclude).reduce((sum, row) => sum + Math.round(Number(row.amount) * 100), 0) / 100;
  const member = people.find(row => row.id === payment.staff_id);
  const selectedPayments = payments.filter(row => row.month === month && (!filter || row.staff_id === filter));
  const input = `block w-full mt-2 mb-4 border rounded-xl px-3 py-3 ${dark ? "bg-gray-800 border-gray-600" : "bg-white border-gray-300"}`;
  async function action(task, message) {
    if (lock.current) return false;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try {
      await task();
      setLedger(await apiRequest("/api/staff"));
      setNotice(message);
      return true;
    } catch (failure) {
      setError(failure instanceof TypeError ? "The connection was interrupted. Reload the ledger before trying again; the entry may already have been saved." : failure.message);
      return false;
    } finally { lock.current = false; setBusy(false); }
  }
  async function saveProfile(event) {
    event.preventDefault();
    if (await action(() => apiRequest(editing ? `/api/staff/${profile.id}` : "/api/staff", { method: editing ? "PUT" : "POST", body: JSON.stringify(profile) }), "Staff profile saved.")) { setProfile(blankStaff()); setEditing(false); }
  }
  async function savePayment(event) {
    event.preventDefault();
    if (!member || !month) return;
    const { staff_id, ...body } = payment;
    if (await action(() => apiRequest(`/api/staff/${staff_id}/payments${editingPayment ? "/" + payment.id : ""}`, { method: editingPayment ? "PUT" : "POST", body: JSON.stringify({ ...body, month }) }), "Salary payment and its expense report entry saved.")) { setPayment(blankPayment()); setEditingPayment(false); }
  }
  async function importDevice() {
    if (!legacy || !window.confirm("Import staff and salary history from this device? Imported payments will also be included in expense reports. If you already entered these salaries as separate expenses, review those entries first to avoid double-counting. The original device records will be kept.")) return;
    await action(() => apiRequest("/api/staff/import", { method: "POST", body: JSON.stringify(importPayload(legacy)) }), "Device records imported. Existing cloud records were preserved; importing again will not duplicate the same payments.");
  }
  function backupDevice() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(legacy, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "DairyFlow-device-staff-backup.json"; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className={`max-w-7xl mx-auto px-4 py-8 ${bg}`}>
    <button className="text-green-600 font-semibold mb-6" onClick={() => setPage("Administration")}>Back to Administration</button>
    <h1 className="text-3xl font-bold mb-3">Staff Management</h1>
    <p className="mb-5">Staff profiles, monthly salaries and payment history are saved for your dairy across devices. Salary payments also appear in expense reports on their payment date.</p>
    {error && <p role="alert" className="text-red-600 mb-4">{error} <button className="underline" disabled={busy} onClick={() => { setError(""); setRetry(value => value + 1); }}>Reload ledger</button></p>}
    {notice && <p role="status" className="text-green-600 mb-4">{notice}</p>}
    {legacy && (legacy.staff.length > 0 || legacy.payments.length > 0) && <section className={`rounded-2xl border p-5 mb-6 ${card}`}>
      <h2 className="text-lg font-bold">Records on this device</h2><p className="my-3">{legacy.staff.length} staff profiles and {legacy.payments.length} payments are available to import. Original records are kept as a backup.</p>
      <button disabled={busy || !ledger} onClick={importDevice} className="bg-green-700 text-white px-4 py-3 rounded-xl mr-4">Import device records</button><button onClick={backupDevice} className="underline">Download device backup</button>
    </section>}
    {!ledger ? <p role="status">Loading staff ledger…</p> : <>
      <fieldset disabled={busy}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={saveProfile} className={`rounded-2xl border p-5 ${card}`}>
            <h2 className="text-xl font-bold mb-4">{editing ? "Edit staff profile" : "Add staff member"}</h2>
            <label>Staff name<input className={input} maxLength={120} required value={profile.name} onChange={e => setProfile({ ...profile, name: e.target.value })} /></label>
            <label>Staff phone<input className={input} inputMode="numeric" pattern="[0-9]{10}" maxLength={10} value={profile.phone} onChange={e => setProfile({ ...profile, phone: e.target.value })} /></label>
            <label>Assigned duty<input className={input} maxLength={160} value={profile.duty} onChange={e => setProfile({ ...profile, duty: e.target.value })} /></label>
            <label>Default monthly salary (INR)<input className={input} type="number" min="0.01" max="9999999999.99" step="0.01" required value={profile.salary} onChange={e => setProfile({ ...profile, salary: e.target.value })} /></label>
            <label>Staff notes<textarea className={input} maxLength={1000} value={profile.notes} onChange={e => setProfile({ ...profile, notes: e.target.value })} /></label>
            <button className="bg-green-700 text-white px-4 py-3 rounded-xl" type="submit">Save staff profile</button>{editing && <button type="button" className="underline ml-4" onClick={() => { setProfile(blankStaff()); setEditing(false); }}>Cancel profile edit</button>}
          </form>
          <form onSubmit={savePayment} className={`rounded-2xl border p-5 ${card}`}>
            <h2 className="text-xl font-bold mb-4">{editingPayment ? "Edit salary payment" : "Record salary payment"}</h2>
            <p className="mb-4 text-sm">This records an offline payment only. No money is transferred.</p>
            <label>Salary month<input className={input} type="month" required disabled={editingPayment} value={month} onChange={e => setMonth(e.target.value)} /></label>
            <label>Staff member<select aria-label="Staff member" className={input} required disabled={editingPayment} value={payment.staff_id} onChange={e => setPayment({ ...payment, staff_id: e.target.value })}><option value="">Choose staff</option>{people.filter(row => row.active || editingPayment && row.id === payment.staff_id).map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
            {member && <p className="mb-4">Monthly salary: {money(salaryFor(member))} · Already paid: {money(paidFor(member.id, editingPayment ? payment.id : ""))}</p>}
            <label>Amount paid (INR)<input className={input} type="number" min="0.01" max={member ? Math.max(0, Math.round((salaryFor(member) - paidFor(member.id, editingPayment ? payment.id : "")) * 100) / 100) : "9999999999.99"} step="0.01" required value={payment.amount} onChange={e => setPayment({ ...payment, amount: e.target.value })} /></label>
            <label>Payment date<input className={input} type="date" required value={payment.paid_date} onChange={e => setPayment({ ...payment, paid_date: e.target.value })} /></label>
            <label>Payment method<select aria-label="Payment method" className={input} value={payment.mode} onChange={e => setPayment({ ...payment, mode: e.target.value })}>{["Cash", "Bank Transfer", "UPI", "Other"].map(mode => <option key={mode} value={mode}>{mode}</option>)}</select></label>
            <label>Payment notes<textarea className={input} maxLength={1000} value={payment.notes} onChange={e => setPayment({ ...payment, notes: e.target.value })} /></label>
            <button className="bg-green-700 text-white px-4 py-3 rounded-xl" type="submit">Save salary payment</button>{editingPayment && <button className="underline ml-4" type="button" onClick={() => { setPayment(blankPayment()); setEditingPayment(false); }}>Cancel payment edit</button>}
          </form>
        </div>
        <label className="block my-6"><input type="checkbox" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} /> Show archived staff</label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">{people.filter(row => row.active || showArchived).map(row => <section key={row.id} className={`rounded-2xl border p-5 ${card}`}>
          <h2 className="text-xl font-bold">{row.name}{!row.active && " (Archived)"}</h2><p className="my-2">{row.phone} · {row.duty}</p><p>Paid for {month}: {money(paidFor(row.id))}</p><p>Remaining: {money(Math.max(0, salaryFor(row) - paidFor(row.id)))}</p>
          <form className="my-4" onSubmit={e => { e.preventDefault(); const salary = new FormData(e.currentTarget).get("salary"); action(() => apiRequest(`/api/staff/${row.id}/salary/${month}`, { method: "PUT", body: JSON.stringify({ salary }) }), "Monthly salary saved. Past months are unchanged."); }}>
            <label>Salary for {month}<input key={`${row.id}:${month}:${salaryFor(row)}`} aria-label={`${row.name} monthly salary`} name="salary" className={input} type="number" min="0.01" max="9999999999.99" step="0.01" required defaultValue={salaryFor(row)} /></label><button type="submit" className="underline">Save monthly salary</button>
          </form>
          <button type="button" className="underline mr-4" onClick={() => { setProfile({ ...row, salary: String(row.salary) }); setEditing(true); window.scrollTo(0, 0); }}>Edit profile</button>
          <button type="button" className="underline" onClick={() => { if (window.confirm(`${row.active ? "Archive" : "Restore"} ${row.name}? Payment history will be kept.`)) action(() => apiRequest(`/api/staff/${row.id}`, { method: "PUT", body: JSON.stringify({ ...row, active: !row.active }) }), row.active ? "Staff archived; payment history kept." : "Staff restored."); }}>{row.active ? "Archive staff" : "Restore staff"}</button>
        </section>)}</div>
        <h2 className="text-2xl font-bold mb-4">Salary payment history · {month}</h2>
        <label>Filter staff<select aria-label="Filter staff" className={input} value={filter} onChange={e => setFilter(e.target.value)}><option value="">All staff</option>{people.map(row => <option key={row.id} value={row.id}>{row.name}{!row.active ? " (Archived)" : ""}</option>)}</select></label>
        {!selectedPayments.length ? <p>No payments for this selection.</p> : <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr>{["Staff", "Salary month", "Paid date", "Amount", "Method", "Notes", "Actions"].map(label => <th key={label} className="p-3">{label}</th>)}</tr></thead><tbody>{selectedPayments.map(row => <tr key={row.id}><td className="p-3">{row.staff_name}</td><td className="p-3">{row.month}</td><td className="p-3 whitespace-nowrap">{row.paid_date}</td><td className="p-3">{money(row.amount)}</td><td className="p-3">{row.mode}</td><td className="p-3">{row.notes}</td><td className="p-3"><button className="underline mr-4" onClick={() => { setPayment({ id: row.id, staff_id: row.staff_id, amount: String(row.amount), paid_date: row.paid_date, mode: row.mode, notes: row.notes }); setEditingPayment(true); window.scrollTo(0, 0); }}>Edit payment</button><button className="underline text-red-600" onClick={() => { if (window.confirm("Delete this salary payment and its linked expense?")) action(() => apiRequest(`/api/staff/${row.staff_id}/payments/${row.id}`, { method: "DELETE" }), "Payment and linked expense deleted."); }}>Delete payment</button></td></tr>)}</tbody></table></div>}
      </fieldset>
    </>}
  </div>;
}
