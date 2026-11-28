import FinancialReport from "../components/FinancialReport.jsx";
export default function AdminPayments({ setPage, bg }) {
  return <div className={`max-w-7xl mx-auto px-4 py-8 ${bg}`}>
    <button onClick={()=>setPage("Administration")} className="text-green-500 font-semibold mb-6">Back to Administration</button>
    <h1 className="text-3xl font-bold">Purchase Amounts</h1>
    <FinancialReport />
  </div>;
}
