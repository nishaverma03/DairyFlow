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
      const { default: ExcelJS } = await import("exceljs");
      const book = new ExcelJS.Workbook();
      const summary = book.addWorksheet("Monthly purchases");
      summary.addRow(["Month", month]);
      summary.addRow(["Customer", "Delivered litres", "Present days", "Absent days", "Total purchased (INR)"]);
      rows.forEach(r => summary.addRow([r.name, Number(r.litres), r.present, r.absent, Number(r.amount)]));
      summary.addRow(["Total", litres, rows.reduce((s,r)=>s+r.present,0), rows.reduce((s,r)=>s+r.absent,0), paise/100]);
      const detail = book.addWorksheet("Deliveries");
      detail.addRow(["Date", "Customer", "Attendance", "Actual litres", "Saved rate (INR/L)", "Amount (INR)"]);
      entries.forEach(r => detail.addRow([r.day, r.name, r.status, Number(r.milk), Number(r.rate), Number(r.amount)]));
      for (const [sheet, header] of [[summary, 2], [detail, 1]]) {
        sheet.views = [{state:"frozen", ySplit:header}];
        sheet.columns.forEach(column => { column.width = 24; });
        sheet.getRow(header).eachCell(cell => {
          cell.font = {bold:true, color:{argb:"FFFFFFFF"}};
          cell.fill = {type:"pattern",pattern:"solid",fgColor:{argb:"FF166044"}};
        });
      }
      summary.getColumn(5).numFmt = "#,##0.00";
      detail.getColumn(5).numFmt = "#,##0.00";
      detail.getColumn(6).numFmt = "#,##0.00";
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
    <p className="text-sm mb-4">Charges use the quantity and rate saved for each delivery.</p>
    {error && <p role="alert">{error} <button onClick={()=>{setError("");setRetry(r=>r+1);}} className="underline">Retry</button></p>}
    {!month ? <p>Select a month.</p> : !data && !error ? <p role="status">Loading saved deliveries…</p> : data && <>
      <div className="rounded-xl bg-green-100 text-green-950 p-4 mb-4">
        <p>Total milk purchased · {month}</p>
        <strong className="text-2xl">₹{(paise/100).toFixed(2)}</strong>
        <p>{litres.toFixed(3)} L delivered</p>
      </div>
      <button disabled={busy} onClick={download} className="bg-green-700 text-white rounded-xl px-4 py-3 mb-4 disabled:opacity-60">
        {busy ? "Preparing report…" : "Download Excel report"}
      </button>
      {rows.length ? <div className="overflow-x-auto"><table className="w-full text-left">
        <thead><tr>{["Buyer", "Litres", "Present", "Absent", "Total (INR)"].map(h=><th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{rows.map(r=><tr key={r.customer_id}><td className="p-3">{r.name}</td><td className="p-3">{Number(r.litres).toFixed(3)}</td><td className="p-3">{r.present}</td><td className="p-3">{r.absent}</td><td className="p-3">₹{Number(r.amount).toFixed(2)}</td></tr>)}</tbody>
      </table></div> : <p>No saved deliveries for this month.</p>}
      {entries.length > 0 && <div className="overflow-x-auto mt-5">
        <h3 className="font-semibold mb-2">Saved deliveries</h3>
        <table className="w-full text-left">
          <thead><tr>{["Date", "Buyer", "Status", "Litres", "Rate (INR/L)", "Amount (INR)"].map(h=><th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>{entries.map(r=><tr key={r.customer_id + r.day}>
            <td className="p-3 whitespace-nowrap">{r.day}</td><td className="p-3">{r.name}</td>
            <td className="p-3">{r.status}</td><td className="p-3">{Number(r.milk).toFixed(3)}</td>
            <td className="p-3">{Number(r.rate).toFixed(2)}</td><td className="p-3">{Number(r.amount).toFixed(2)}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </>}
  </section>;
}
