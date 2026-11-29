import FinancialReport from "../components/FinancialReport.jsx";

export default function ModulePage({ selectedCustomer, module, goBack, bg }) {
  return <div className={`max-w-5xl mx-auto px-4 py-8 ${bg}`}>
    <button onClick={goBack} className="text-green-500 font-semibold mb-6">Back to Profile</button>
    <h1 className="text-2xl font-bold">{selectedCustomer.name} · {module}</h1>
    <FinancialReport customer={selectedCustomer} />
  </div>;
}
