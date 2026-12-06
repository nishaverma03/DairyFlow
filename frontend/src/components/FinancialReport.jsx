import { reportWorkbook } from "../utils/reportWorkbook.js";
import TestReportEmail from "./TestReportEmail.jsx";
import { useEffect, useState } from "react";
import { apiRequest } from "../api/dairyApi.js";

import { localDay } from "../utils/dates.js";

export default function FinancialReport({ customer, showEmailTest = false }) {
  const [month, setMonth] = useState(localDay().slice(0, 7));
  const [savedData, setSavedData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    if (!month) return;
    const [year, number] = month.split("-");
    apiRequest(`/api/reports/${year}/${Number(number)}`).then(result => {
      if (active) setSavedData({ month, retry, value: result });
    }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [month, retry]);

  const data = savedData?.month === month && savedData?.retry === retry ? savedData.value : null;
  const rows = (data?.customers || []).filter(row => !customer || row.customer_id === customer.id);
  const entries = (data?.deliveries || []).filter(row => !customer || row.customer_id === customer.id);
  const paise = rows.reduce((sum, row) => sum + Math.round(Number(row.amount) * 100), 0);
  const litres = rows.reduce((sum, row) => sum + Number(row.litres), 0);

  async function download() {
    setBusy(true);
    try {
      const book = await reportWorkbook(data, month, customer?.id ?? null);
      const bytes = await book.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([bytes], {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
      const link = document.createElement("a");
      link.href=url;
      link.download=`DairyFlow-${customer?.id || "all"}-${month}.xlsx`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    } catch { setError("Download failed. Please try again."); }
    finally { setBusy(false); }
  }

  return <section className="my-5">
    <label className="block font-semibold">Report month
      <input type="month" value={month} onChange={e=>{setError("");setMonth(e.target.value);}}
        className="block my-3 rounded-lg border px-3 py-2 bg-white text-gray-900" />
    </label>
    {showEmailTest && <TestReportEmail key={month} month={month} />}
    <p className="text-sm mb-4">Charges use the quantity and rate saved for each delivery. Inactive buyers remain here because their previous deliveries are part of this month’s totals.</p>
    {error && <p role="alert">{error} <button onClick={()=>{setError("");setRetry(r=>r+1);}} className="underline">Retry</button></p>}
    {!month ? <p>Select a month.</p> : !data && !error ? <p role="status">Loading saved deliveries…</p> : data && <>
      <div className="rounded-xl bg-green-100 text-green-950 p-4 mb-4">
        <p>Total milk purchased · {month}</p>
        <strong className="text-2xl">₹{(paise/100).toFixed(2)}</strong>
        <p>{litres.toFixed(3)} L delivered</p>
      </div>
      {!customer && Array.isArray(data.expenses) && <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        {[["Milk sales", data.total_amount], ["Expenses (paid and unpaid)", data.total_expenses], ["Net profit / loss", data.net_profit]].map(([label, amount]) => <div key={label} className="rounded-xl border p-4"><p>{label}</p><strong className="text-xl">₹{Number(amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div>)}
      </div>}
      {!customer && data.expense_categories && <div className="rounded-xl border p-4 mb-5">
        <h3 className="font-semibold mb-3">Expense breakdown</h3>
        <p className="text-sm mb-3">Net profit / loss = milk sales − total expenses from all categories, including paid and unpaid costs.</p>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {["Feed & Nutrition", "Vaccination & Medicines", "Staff Management", "Farm Inventory"].map(category => <div key={category} className="flex justify-between gap-3"><dt>{category}</dt><dd className="font-semibold">₹{Number(data.expense_categories[category] || 0).toFixed(2)}</dd></div>)}
        </dl>
      </div>}
      <button disabled={busy} onClick={download} className="bg-green-700 text-white rounded-xl px-4 py-3 mb-4 disabled:opacity-60">
        {busy ? "Preparing report…" : "Download Excel report"}
      </button>
      {rows.length ? <div className="overflow-x-auto"><table className="w-full text-left">
        <thead><tr>{["Buyer", "Litres", "Present", "Absent", "Total (INR)"].map(h=><th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{rows.map(r=><tr key={r.customer_id}><td className="p-3">{r.name}{r.active === false && <span className="ml-2 text-sm font-semibold">(Inactive)</span>}</td><td className="p-3">{Number(r.litres).toFixed(3)}</td><td className="p-3">{r.present}</td><td className="p-3">{r.absent}</td><td className="p-3">₹{Number(r.amount).toFixed(2)}</td></tr>)}</tbody>
      </table></div> : <p>No saved deliveries for this month.</p>}
      {!customer && data.expenses?.length > 0 && <div className="overflow-x-auto my-5">
        <h3 className="font-semibold mb-2">Monthly expenses</h3>
        <table className="w-full text-left"><thead><tr>{["Date", "Category", "Description", "Amount (INR)", "Status", "Paid date"].map(label => <th key={label} className="p-3">{label}</th>)}</tr></thead>
          <tbody>{data.expenses.map(row => <tr key={row.id}><td className="p-3 whitespace-nowrap">{row.expense_date}</td><td className="p-3">{row.category}</td><td className="p-3">{row.description}</td><td className="p-3">{Number(row.amount).toFixed(2)}</td><td className="p-3">{row.payment_status}</td><td className="p-3 whitespace-nowrap">{row.paid_date || "—"}</td></tr>)}</tbody>
        </table>
      </div>}
      {entries.length > 0 && <div className="overflow-x-auto mt-5">
        <h3 className="font-semibold mb-2">Saved deliveries</h3>
        <table className="w-full text-left">
          <thead><tr>{["Date", "Buyer", "Status", "Litres", "Rate (INR/L)", "Amount (INR)"].map(h=><th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>{entries.map(r=><tr key={r.customer_id + r.day}>
            <td className="p-3 whitespace-nowrap">{r.day}</td><td className="p-3">{r.name}{r.active === false && <span className="ml-2 text-sm font-semibold">(Inactive)</span>}</td>
            <td className="p-3">{r.status}</td><td className="p-3">{Number(r.milk).toFixed(3)}</td>
            <td className="p-3">{Number(r.rate).toFixed(2)}</td><td className="p-3">{Number(r.amount).toFixed(2)}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </>}
  </section>;
}
