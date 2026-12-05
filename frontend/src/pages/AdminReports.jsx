import FinancialReport from "../components/FinancialReport.jsx";
export default function AdminReports({ setPage, bg }) {
  return <div className={`max-w-7xl mx-auto px-4 py-8 ${bg}`}>
    <button onClick={()=>setPage("Administration")} className="text-green-500 font-semibold mb-6">Back to Administration</button>
    <h1 className="text-3xl font-bold">Dairy Reports</h1>
    <button onClick={() => setPage("AdminExpenses")} className="underline text-green-600 my-4">Manage expenses</button>
    <FinancialReport showEmailTest />
  </div>;
}
