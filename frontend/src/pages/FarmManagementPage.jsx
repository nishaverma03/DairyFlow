
import { useEffect, useState } from "react";
import { useLanguage } from "../context/LanguageContext.jsx";

const readMonthlyExpense = (storage, dateField, amountField, month) => {
  try {
    const data = JSON.parse(localStorage.getItem(storage) || "[]");

    return data
      .filter((record) => record[dateField]?.slice(0, 7) === month)
      .reduce((sum, record) => sum + Number(record[amountField] || 0), 0);
  } catch {
    return 0;
  }
};

export default function FarmManagementPage({
  page,
  setPage,
  dark,
  bg,
  card,
  muted,
  monthlySales = 0,
  monthKey,
}) {
  const { t } = useLanguage();
  const isHindi = t("Home") !== "Home";
  const tr = (english, hindi) => isHindi ? hindi : english;

  const isStaff = page === "FarmStaff";
  const currentYear = new Date().getFullYear();
  const currentMonth = String(new Date().getMonth() + 1).padStart(2, "0");

  const configurations = {
    FarmFeed: {
      title: tr("Feed & Nutrition", "चारा और पोषण"),
      icon: "🌾",
      description: tr(
        "Manage daily cattle feeding and nutrition records.",
        "पशुओं के दैनिक चारे और पोषण का रिकॉर्ड रखें।"
      ),
      storage: "dairyflow_feed_records",
      fields: [
        { name: "feedName", label: tr("Feed Name", "चारे का नाम") },
        { name: "quantity", label: tr("Quantity", "मात्रा"), type: "number" },
        { name: "unit", label: tr("Unit", "इकाई") },
        { name: "feedingDate", label: tr("Expense Date", "खर्च की तारीख"), type: "date" },
        { name: "cost", label: tr("Feed Cost (₹)", "चारे का खर्च (₹)"), type: "number" },
        { name: "notes", label: tr("Notes", "जानकारी"), required: false },
      ],
    },

    FarmMedicine: {
      title: tr("Vaccination & Medicines", "टीकाकरण और दवाइयाँ"),
      icon: "💉",
      description: tr(
        "Maintain vaccination, injection and medicine records.",
        "टीकाकरण, इंजेक्शन और दवाइयों का रिकॉर्ड रखें।"
      ),
      storage: "dairyflow_medicine_records",
      fields: [
        { name: "medicine", label: tr("Medicine Name", "दवाई का नाम") },
        { name: "dateGiven", label: tr("Date Given", "देने की तारीख"), type: "date" },
        { name: "cost", label: tr("Medicine Cost (₹)", "दवाई का खर्च (₹)"), type: "number" },
        { name: "nextDose", label: tr("Next Dose Date", "अगली खुराक की तारीख"), type: "date", required: false },
        { name: "vetName", label: tr("Veterinarian Name", "पशु चिकित्सक का नाम"), required: false },
        { name: "notes", label: tr("Notes", "जानकारी"), required: false },
      ],
    },

    FarmHealth: {
      title: tr("Livestock Health", "पशुओं का स्वास्थ्य"),
      icon: "🐄",
      description: tr(
        "Keep cattle health and medical history records.",
        "पशुओं के स्वास्थ्य और चिकित्सा का रिकॉर्ड रखें।"
      ),
      storage: "dairyflow_health_records",
      fields: [
        { name: "breed", label: tr("Breed", "नस्ल"), required: false },
        { name: "health", label: tr("Health Status", "स्वास्थ्य की स्थिति"), required: false },
        { name: "checkupDate", label: tr("Checkup Date", "जाँच की तारीख"), type: "date", required: false },
        { name: "vetCost", label: tr("Treatment / Vet Cost (₹)", "इलाज / डॉक्टर का खर्च (₹)"), type: "number", required: false },
        { name: "notes", label: tr("Medical Notes", "चिकित्सा जानकारी"), required: false },
      ],
    },

    FarmStaff: {
      title: tr("Staff Management", "कर्मचारी प्रबंधन"),
      icon: "👨‍🌾",
      description: tr(
        "Manage staff details, monthly salaries, expenses and profit & loss.",
        "कर्मचारियों की जानकारी, मासिक वेतन, खर्च और लाभ-हानि का प्रबंधन करें।"
      ),
      storage: "dairyflow_staff_records",
      fields: [
        { name: "name", label: tr("Staff Name", "कर्मचारी का नाम") },
        { name: "phone", label: tr("Phone Number", "फोन नंबर"), required: false },
        { name: "duty", label: tr("Assigned Duty", "काम"), required: false },
        { name: "salary", label: tr("Monthly Salary (₹)", "मासिक वेतन (₹)"), type: "number" },
        { name: "notes", label: tr("Notes", "जानकारी"), required: false },
      ],
    },

    FarmInventory: {
      title: tr("Farm Inventory & Data", "फार्म स्टॉक और डेटा"),
      icon: "📦",
      description: tr(
        "Monitor stock, purchases and farm expenses.",
        "स्टॉक, खरीदारी और फार्म के खर्चों का हिसाब रखें।"
      ),
      storage: "dairyflow_inventory_records",
      fields: [
        { name: "itemName", label: tr("Item Name", "सामान का नाम") },
        { name: "category", label: tr("Category", "श्रेणी"), required: false },
        { name: "quantity", label: tr("Available Quantity", "उपलब्ध मात्रा"), type: "number", required: false },
        { name: "unit", label: tr("Unit", "इकाई"), required: false },
        { name: "purchaseDate", label: tr("Purchase Date", "खरीदने की तारीख"), type: "date" },
        { name: "expense", label: tr("Purchase Expense (₹)", "खरीद का खर्च (₹)"), type: "number" },
        { name: "supplier", label: tr("Supplier Name", "सप्लायर का नाम"), required: false },
      ],
    },
  };

  const config = configurations[page];

  const [records, setRecords] = useState([]);
  const [form, setForm] = useState({});
  const [showForm, setShowForm] = useState(false);

  const [payments, setPayments] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(String(currentYear));
  const [selectedStaff, setSelectedStaff] = useState(null);

  const [expenseOverrides, setExpenseOverrides] = useState({});
  const [paymentForm, setPaymentForm] = useState({
    amountPaid: "",
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMode: "Cash",
  });

  const selectedMonthKey = `${selectedYear}-${selectedMonth}`;

  useEffect(() => {
    if (!config) return;

    try {
      const saved = JSON.parse(localStorage.getItem(config.storage) || "[]");
      setRecords(Array.isArray(saved) ? saved : []);
    } catch {
      setRecords([]);
    }

    if (isStaff) {
      try {
        const savedPayments = JSON.parse(
          localStorage.getItem("dairyflow_staff_salary_payments") || "[]"
        );
        setPayments(Array.isArray(savedPayments) ? savedPayments : []);
      } catch {
        setPayments([]);
      }
    }

    setForm({});
    setShowForm(false);
    setSelectedStaff(null);
  }, [page]);

  useEffect(() => {
    if (!isStaff) return;

    try {
      const saved = JSON.parse(
        localStorage.getItem("dairyflow_monthly_expense_overrides") || "{}"
      );
      setExpenseOverrides(saved && typeof saved === "object" ? saved : {});
    } catch {
      setExpenseOverrides({});
    }
  }, [isStaff]);

  if (!config) return null;

  const saveRecords = (updatedRecords) => {
    try {
      localStorage.setItem(config.storage, JSON.stringify(updatedRecords));
      setRecords(updatedRecords);
    } catch {
      alert(tr(
        "Unable to save records. Browser storage may be full.",
        "रिकॉर्ड सेव नहीं हो पाया।"
      ));
    }
  };

  const savePayments = (updatedPayments) => {
    try {
      localStorage.setItem(
        "dairyflow_staff_salary_payments",
        JSON.stringify(updatedPayments)
      );
      setPayments(updatedPayments);
    } catch {
      alert(tr(
        "Unable to save payment records.",
        "भुगतान का रिकॉर्ड सेव नहीं हो पाया।"
      ));
    }
  };

  const saveExpenseOverride = (field, value) => {
    const updated = {
      ...expenseOverrides,
      [selectedMonthKey]: {
        ...(expenseOverrides[selectedMonthKey] || {}),
        [field]: value,
      },
    };

    try {
      localStorage.setItem(
        "dairyflow_monthly_expense_overrides",
        JSON.stringify(updated)
      );
      setExpenseOverrides(updated);
    } catch {
      alert(tr(
        "Unable to save expense changes.",
        "खर्च में बदलाव सेव नहीं हो पाए।"
      ));
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const emptyField = config.fields.find(
      (field) =>
        field.required !== false &&
        !String(form[field.name] ?? "").trim()
    );

    if (emptyField) {
      alert(`${tr("Please enter", "कृपया दर्ज करें")} ${emptyField.label}`);
      return;
    }

    if (isStaff) {
      if (form.phone && !/^\d{10}$/.test(form.phone)) {
        alert(tr(
          "Enter a valid 10-digit phone number.",
          "सही 10 अंकों का फोन नंबर दर्ज करें।"
        ));
        return;
      }

      if (!Number.isFinite(Number(form.salary)) || Number(form.salary) <= 0) {
        alert(tr(
          "Enter a valid monthly salary.",
          "सही मासिक वेतन दर्ज करें।"
        ));
        return;
      }
    }

    const newRecord = {
      ...form,
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      createdAt: new Date().toISOString(),
    };

    saveRecords([newRecord, ...records]);
    setForm({});
    setShowForm(false);

    alert(tr(
      "Record saved successfully!",
      "रिकॉर्ड सफलतापूर्वक सेव हो गया!"
    ));
  };

  const deleteRecord = (id) => {
    if (!window.confirm(tr(
      "Delete this record?",
      "क्या यह रिकॉर्ड हटाना चाहते हैं?"
    ))) return;

    saveRecords(records.filter((record) => record.id !== id));

    if (isStaff) {
      savePayments(payments.filter((payment) => payment.staffId !== id));
    }
  };

  const formatDate = (value) => {
    if (!value) return "—";

    return new Date(`${value}T00:00:00`).toLocaleDateString(
      isHindi ? "hi-IN" : "en-IN"
    );
  };

  const formatMonth = (value) => {
    if (!value) return "—";

    const [year, month] = value.split("-");

    return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString(
      isHindi ? "hi-IN" : "en-IN",
      { month: "long", year: "numeric" }
    );
  };

  const money = (amount) =>
    `₹${Number(amount || 0).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;

  const reportMonth = selectedMonthKey;
  const reportMonthLabel = formatMonth(reportMonth);

  const calculatedFeed = readMonthlyExpense(
    "dairyflow_feed_records",
    "feedingDate",
    "cost",
    reportMonth
  );

  const calculatedMedicine = readMonthlyExpense(
    "dairyflow_medicine_records",
    "dateGiven",
    "cost",
    reportMonth
  );

  const calculatedHealth = readMonthlyExpense(
    "dairyflow_health_records",
    "checkupDate",
    "vetCost",
    reportMonth
  );

  const calculatedInventory = readMonthlyExpense(
    "dairyflow_inventory_records",
    "purchaseDate",
    "expense",
    reportMonth
  );

  const monthlyOverrides = expenseOverrides[reportMonth] || {};

  const reportFeed = Number(
    monthlyOverrides.feed ?? calculatedFeed
  );

  const reportMedicine = Number(
    monthlyOverrides.medicine ?? calculatedMedicine
  );

  const reportHealth = Number(
    monthlyOverrides.health ?? calculatedHealth
  );

  const reportInventory = Number(
    monthlyOverrides.inventory ?? calculatedInventory
  );

  const reportStaff = records.reduce(
    (sum, staff) => sum + Number(staff.salary || 0),
    0
  );

  const calculatedTotalExpenses =
    reportFeed +
    reportMedicine +
    reportHealth +
    reportInventory +
    reportStaff;

  const reportExpenses = Number(
    monthlyOverrides.totalExpenses ?? calculatedTotalExpenses
  );

  const reportSales = Number(monthlySales || 0);
  const reportProfit = reportSales - reportExpenses;

  const staffMonthlyPayments = (staffId) =>
    payments.filter(
      (payment) =>
        payment.staffId === staffId &&
        payment.salaryMonth === selectedMonthKey
    );

  const getPaidAmount = (staffId) =>
    staffMonthlyPayments(staffId).reduce(
      (total, payment) => total + Number(payment.amountPaid || 0),
      0
    );

  const totalSalary = records.reduce(
    (total, staff) => total + Number(staff.salary || 0),
    0
  );

  const totalPaid = records.reduce(
    (total, staff) => total + getPaidAmount(staff.id),
    0
  );

  const totalPending = Math.max(0, totalSalary - totalPaid);

  const getStatus = (staff) => {
    const paid = getPaidAmount(staff.id);
    const salary = Number(staff.salary || 0);

    if (paid >= salary) return tr("Fully Paid", "पूरा भुगतान");
    if (paid > 0) return tr("Partially Paid", "आंशिक भुगतान");
    return tr("Pending", "बाकी");
  };

  const recordPayment = (event) => {
    event.preventDefault();

    if (!selectedStaff) return;

    const amount = Number(paymentForm.amountPaid);
    const salary = Number(selectedStaff.salary);

    const alreadyPaid = payments
      .filter(
        (payment) =>
          payment.staffId === selectedStaff.id &&
          payment.salaryMonth === selectedMonthKey
      )
      .reduce((total, payment) => total + Number(payment.amountPaid || 0), 0);

    const pending = Math.max(0, salary - alreadyPaid);

    if (!Number.isFinite(amount) || amount <= 0 || amount > pending) {
      alert(
        `${tr("Enter an amount up to", "कृपया अधिकतम राशि दर्ज करें")}: ${money(pending)}`
      );
      return;
    }

    if (!paymentForm.paymentDate) {
      alert(tr("Select a payment date.", "भुगतान की तारीख चुनें।"));
      return;
    }

    const newPayment = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      staffId: selectedStaff.id,
      staffName: selectedStaff.name,
      salaryMonth: selectedMonthKey,
      salary,
      amountPaid: amount,
      paymentDate: paymentForm.paymentDate,
      paymentMode: paymentForm.paymentMode,
      paymentType: "Offline",
      createdAt: new Date().toISOString(),
    };

    savePayments([newPayment, ...payments]);
    setSelectedStaff(null);
    setPaymentForm({
      amountPaid: "",
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMode: "Cash",
    });

    alert(tr(
      "Offline payment recorded successfully!",
      "ऑफलाइन भुगतान सफलतापूर्वक दर्ज हो गया!"
    ));
  };

  const inputClass = `w-full rounded-xl border px-4 py-3 outline-none focus:ring-2 focus:ring-green-500 ${
    dark
      ? "bg-gray-800 border-gray-700 text-white"
      : "bg-white border-gray-200 text-gray-900"
  }`;

  const yearOptions = Array.from(
    { length: 16 },
    (_, index) => currentYear - 10 + index
  );

  const expenseFields = [
    {
      key: "feed",
      label: tr("Feed Expenses", "चारे का खर्च"),
      amount: reportFeed,
    },
    {
      key: "medicine",
      label: tr("Medicine Expenses", "दवाइयों का खर्च"),
      amount: reportMedicine,
    },
    {
      key: "health",
      label: tr("Livestock Treatment", "पशुओं के इलाज का खर्च"),
      amount: reportHealth,
    },
    {
      key: "inventory",
      label: tr("Inventory Purchases", "स्टॉक की खरीदारी"),
      amount: reportInventory,
    },
  ];

  return (
    <div className={`max-w-7xl mx-auto px-4 py-8 ${bg}`}>
      <button
        onClick={() => setPage("Administration")}
        className="mb-6 text-green-500 font-semibold"
      >
        ← {tr("Back to Administration", "एडमिनिस्ट्रेशन पर वापस जाएँ")}
      </button>

      <div className={`rounded-2xl border p-6 md:p-8 ${card}`}>
        <div className="text-5xl mb-3">{config.icon}</div>
        <h1 className="text-3xl font-bold">{config.title}</h1>
        <p className={`mt-2 ${muted}`}>{config.description}</p>
        <p className={`mt-4 ${muted}`}>
          {tr("Total Records", "कुल रिकॉर्ड")}: <strong>{records.length}</strong>
        </p>
      </div>

      {isStaff && (
        <>
          <div className={`mt-7 rounded-2xl border p-5 ${card}`}>
            <h2 className="text-xl font-bold mb-4">
              {tr("Salary Calendar", "वेतन कैलेंडर")}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
              <div>
                <label className="block font-semibold mb-2">
                  {tr("Choose Month", "महीना चुनें")}
                </label>
                <select
                  value={selectedMonth}
                  onChange={(event) => setSelectedMonth(event.target.value)}
                  className={inputClass}
                >
                  {Array.from({ length: 12 }, (_, index) => {
                    const month = String(index + 1).padStart(2, "0");
                    const monthName = new Date(2000, index, 1).toLocaleDateString(
                      isHindi ? "hi-IN" : "en-IN",
                      { month: "long" }
                    );

                    return (
                      <option key={month} value={month}>
                        {monthName}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-2">
                  {tr("Choose Year", "वर्ष चुनें")}
                </label>
                <select
                  value={selectedYear}
                  onChange={(event) => setSelectedYear(event.target.value)}
                  className={inputClass}
                >
                  {yearOptions.map((year) => (
                    <option key={year} value={String(year)}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <p className={`mt-4 text-sm ${muted}`}>
              {tr("Selected Period", "चुनी गई अवधि")}:{" "}
              <strong>{formatMonth(selectedMonthKey)}</strong>
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
            <div className={`rounded-2xl border p-5 ${card}`}>
              <p className={muted}>{tr("Total Staff", "कुल कर्मचारी")}</p>
              <h2 className="text-2xl font-bold mt-2">{records.length}</h2>
            </div>

            <div className={`rounded-2xl border p-5 ${card}`}>
              <p className={muted}>{tr("Monthly Salary Expense", "मासिक वेतन खर्च")}</p>
              <h2 className="text-2xl font-bold mt-2">{money(totalSalary)}</h2>
            </div>

            <div className={`rounded-2xl border p-5 ${card}`}>
              <p className={muted}>{tr("Total Paid", "कुल भुगतान")}</p>
              <h2 className="text-2xl font-bold text-green-500 mt-2">
                {money(totalPaid)}
              </h2>
            </div>

            <div className={`rounded-2xl border p-5 ${card}`}>
              <p className={muted}>{tr("Pending Salary", "बाकी वेतन")}</p>
              <h2 className="text-2xl font-bold text-red-500 mt-2">
                {money(totalPending)}
              </h2>
            </div>
          </div>

          <section className={`mt-8 rounded-2xl border p-6 ${card}`}>
            <div className="flex flex-wrap justify-between items-center gap-3">
              <div>
                <h2 className="text-2xl font-bold">
                  {tr("Monthly Profit & Loss", "मासिक लाभ और हानि")}
                </h2>
                <p className={`mt-2 ${muted}`}>
                  {tr("Report Month", "रिपोर्ट का महीना")}: {reportMonthLabel}
                </p>
              </div>

              <span className="text-xs text-green-500 font-semibold">
                {tr("Changes save automatically", "बदलाव अपने आप सेव होते हैं")}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
              <div className="rounded-xl bg-green-500/10 p-5">
                <p className={muted}>
                  {tr("Monthly Milk Sales", "मासिक दूध बिक्री")}
                </p>
                <h3 className="text-2xl font-bold text-green-500 mt-2">
                  {money(reportSales)}
                </h3>
              </div>

              <div className="rounded-xl bg-orange-500/10 p-5">
                <p className={muted}>
                  {tr("Total Monthly Expenses", "कुल मासिक खर्च")}
                </p>
                <h3 className="text-2xl font-bold text-orange-500 mt-2">
                  {money(reportExpenses)}
                </h3>
              </div>

              <div className={`rounded-xl p-5 ${
                reportProfit >= 0 ? "bg-green-500/10" : "bg-red-500/10"
              }`}>
                <p className={muted}>
                  {reportProfit >= 0
                    ? tr("Net Profit", "कुल लाभ")
                    : tr("Net Loss", "कुल हानि")}
                </p>
                <h3 className={`text-2xl font-bold mt-2 ${
                  reportProfit >= 0 ? "text-green-500" : "text-red-500"
                }`}>
                  {money(Math.abs(reportProfit))}
                </h3>
              </div>
            </div>

            <h3 className="text-lg font-bold mt-7 mb-3">
              {tr("Edit Monthly Expenses", "मासिक खर्च संपादित करें")}
            </h3>

            <p className={`text-sm mb-4 ${muted}`}>
              {tr(
                "Edit any amount below. Your manual amount will replace the calculated amount for this month.",
                "नीचे किसी भी राशि को बदलें। आपकी दर्ज की गई राशि इस महीने की गणना की गई राशि की जगह लेगी।"
              )}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {expenseFields.map((field) => (
                <div key={field.key}>
                  <label className="block font-semibold mb-2">
                    {field.label} (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={monthlyOverrides[field.key] ?? field.amount}
                    onChange={(event) =>
                      saveExpenseOverride(field.key, event.target.value)
                    }
                    className={inputClass}
                  />
                </div>
              ))}
            </div>

            <div className="mt-6 border-t border-gray-500/20 pt-5">
              <label className="block font-bold mb-2">
                {tr("Staff Salary Expense (₹)", "कर्मचारियों का वेतन खर्च (₹)")}
              </label>
              <div className={`rounded-xl px-4 py-3 border ${
                dark ? "bg-gray-800 border-gray-700" : "bg-gray-100 border-gray-200"
              }`}>
                {money(reportStaff)}
              </div>
              <p className={`text-xs mt-2 ${muted}`}>
                {tr(
                  "Calculated from the monthly salaries of all staff members.",
                  "सभी कर्मचारियों के मासिक वेतन से गणना की गई है।"
                )}
              </p>
            </div>

            <div className="mt-6 rounded-xl border border-orange-500/30 p-5">
              <label className="block font-bold mb-2">
                {tr("Edit Total Expenses (₹)", "कुल खर्च संपादित करें (₹)")}
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                value={monthlyOverrides.totalExpenses ?? calculatedTotalExpenses}
                onChange={(event) =>
                  saveExpenseOverride("totalExpenses", event.target.value)
                }
                className={inputClass}
              />

              <p className={`text-xs mt-2 ${muted}`}>
                {tr(
                  "This value overrides the calculated total. Edit it whenever you want to adjust the final expense figure.",
                  "यह राशि गणना किए गए कुल खर्च की जगह लेगी। अंतिम खर्च बदलने के लिए इसे कभी भी संपादित करें।"
                )}
              </p>

              <button
                type="button"
                onClick={() => {
                  const updated = { ...expenseOverrides };
                  if (updated[selectedMonthKey]) {
                    delete updated[selectedMonthKey].totalExpenses;
                    if (Object.keys(updated[selectedMonthKey]).length === 0) {
                      delete updated[selectedMonthKey];
                    }
                  }

                  localStorage.setItem(
                    "dairyflow_monthly_expense_overrides",
                    JSON.stringify(updated)
                  );
                  setExpenseOverrides(updated);
                }}
                className="mt-3 text-sm text-green-500 font-semibold"
              >
                {tr("Reset to calculated total", "गणना किए गए कुल खर्च पर वापस जाएँ")}
              </button>
            </div>

            <div className="mt-6 space-y-3">
              <div className="flex justify-between gap-4 border-b border-gray-500/20 pb-3">
                <span className={muted}>{tr("Final Total Expenses", "अंतिम कुल खर्च")}</span>
                <strong className="text-orange-500">{money(reportExpenses)}</strong>
              </div>

              <div className="flex justify-between gap-4 text-lg font-bold">
                <span>
                  {reportProfit >= 0
                    ? tr("Net Profit", "कुल लाभ")
                    : tr("Net Loss", "कुल हानि")}
                </span>
                <span className={reportProfit >= 0 ? "text-green-500" : "text-red-500"}>
                  {money(Math.abs(reportProfit))}
                </span>
              </div>
            </div>

            <p className={`text-xs mt-5 ${muted}`}>
              {tr(
                "Expense changes are stored locally in this browser for each month and year. Salary payments are also recorded manually and offline.",
                "खर्च में बदलाव इस ब्राउज़र में हर महीने और वर्ष के लिए सेव होते हैं। वेतन भुगतान भी मैन्युअल और ऑफलाइन दर्ज किए जाते हैं।"
              )}
            </p>
          </section>
        </>
      )}

      <div className="flex flex-wrap justify-between items-center gap-4 mt-8 mb-5">
        <h2 className="text-2xl font-bold">
          {showForm
            ? tr("Add New Record", "नया रिकॉर्ड जोड़ें")
            : isStaff
              ? tr("Staff Members", "कर्मचारी")
              : tr("Saved Records", "सेव किए गए रिकॉर्ड")}
        </h2>

        <button
          onClick={() => {
            setShowForm(!showForm);
            setForm({});
          }}
          className="bg-green-600 hover:bg-green-700 text-white font-semibold px-5 py-3 rounded-xl"
        >
          {showForm
            ? tr("Cancel", "रद्द करें")
            : isStaff
              ? tr("+ Add Staff", "+ कर्मचारी जोड़ें")
              : tr("+ Add New Record", "+ नया रिकॉर्ड जोड़ें")}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className={`rounded-2xl border p-6 mb-8 ${card}`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {config.fields.map((field) => (
              <div key={field.name}>
                <label className="block font-semibold mb-2">
                  {field.label}
                  {field.required === false && (
                    <span className={`ml-2 text-xs ${muted}`}>
                      ({tr("Optional", "वैकल्पिक")})
                    </span>
                  )}
                </label>

                <input
                  type={field.type || "text"}
                  min={field.type === "number" ? "0" : undefined}
                  step={field.type === "number" ? "any" : undefined}
                  required={field.required !== false}
                  value={form[field.name] || ""}
                  onChange={(event) =>
                    setForm((old) => ({
                      ...old,
                      [field.name]: event.target.value,
                    }))
                  }
                  placeholder={tr("Enter here", "यहाँ दर्ज करें")}
                  className={inputClass}
                />
              </div>
            ))}
          </div>

          <button
            type="submit"
            className="mt-6 bg-green-600 hover:bg-green-700 text-white px-7 py-3 rounded-xl font-semibold"
          >
            {tr("Save Record", "रिकॉर्ड सेव करें")}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {records.length === 0 ? (
          <div className={`col-span-full rounded-2xl border p-10 text-center ${card}`}>
            <div className="text-5xl mb-4">{config.icon}</div>
            <h3 className="text-xl font-bold">
              {tr("No Records Yet", "अभी कोई रिकॉर्ड नहीं है")}
            </h3>
            <p className={`mt-2 ${muted}`}>
              {tr(
                "Click Add New Record to get started.",
                "शुरू करने के लिए नया रिकॉर्ड जोड़ें पर क्लिक करें।"
              )}
            </p>
          </div>
        ) : (
          records.map((record) => (
            <div
              key={record.id}
              className={`rounded-2xl border p-5 shadow-sm ${card}`}
            >
              <div className="flex justify-between items-center mb-4">
                <span className="text-3xl">{config.icon}</span>
                <button
                  onClick={() => deleteRecord(record.id)}
                  className="text-red-500 font-semibold text-sm"
                >
                  {tr("Delete", "हटाएँ")}
                </button>
              </div>

              {isStaff ? (
                <>
                  <h3 className="text-xl font-bold">{record.name}</h3>

                  <div className="space-y-3 mt-4 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className={muted}>{tr("Phone", "फोन")}</span>
                      <span className="font-semibold">{record.phone || "—"}</span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className={muted}>{tr("Duty", "काम")}</span>
                      <span className="font-semibold">{record.duty || "—"}</span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className={muted}>{tr("Monthly Salary", "मासिक वेतन")}</span>
                      <span className="font-semibold">{money(record.salary)}</span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className={muted}>{tr("Paid This Month", "इस महीने दिया")}</span>
                      <span className="font-semibold text-green-500">
                        {money(getPaidAmount(record.id))}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className={muted}>{tr("Pending", "बाकी")}</span>
                      <span className="font-semibold text-red-500">
                        {money(Math.max(
                          0,
                          Number(record.salary || 0) - getPaidAmount(record.id)
                        ))}
                      </span>
                    </div>

                    <div className="pt-3 border-t flex justify-between items-center gap-2">
                      <span className="font-semibold">{getStatus(record)}</span>

                      <button
                        onClick={() => {
                          setSelectedStaff(record);
                          setPaymentForm({
                            amountPaid: "",
                            paymentDate: new Date().toISOString().slice(0, 10),
                            paymentMode: "Cash",
                          });
                        }}
                        disabled={
                          getPaidAmount(record.id) >= Number(record.salary || 0)
                        }
                        className="bg-green-600 hover:bg-green-700 disabled:opacity-40 text-white px-4 py-2 rounded-lg text-sm font-semibold"
                      >
                        {tr("Record Payment", "भुगतान दर्ज करें")}
                      </button>
                    </div>

                    <button
                      onClick={() =>
                        setSelectedStaff(
                          selectedStaff?.historyId === record.id
                            ? null
                            : { historyId: record.id, name: record.name }
                        )
                      }
                      className="text-green-500 font-semibold text-sm"
                    >
                      {selectedStaff?.historyId === record.id
                        ? tr("Hide Payment History", "भुगतान इतिहास छिपाएँ")
                        : tr("View Payment History", "भुगतान इतिहास देखें")}
                    </button>

                    {selectedStaff?.historyId === record.id && (
                      <div className="rounded-xl bg-black/5 dark:bg-white/5 p-3 space-y-3">
                        <p className="font-semibold">
                          {tr("Payment History", "भुगतान इतिहास")}
                        </p>

                        {payments.filter(
                          (payment) => payment.staffId === record.id
                        ).length === 0 ? (
                          <p className={muted}>
                            {tr(
                              "No payments recorded yet.",
                              "अभी कोई भुगतान दर्ज नहीं है।"
                            )}
                          </p>
                        ) : (
                          payments
                            .filter((payment) => payment.staffId === record.id)
                            .sort((a, b) =>
                              b.paymentDate.localeCompare(a.paymentDate)
                            )
                            .map((payment) => (
                              <div
                                key={payment.id}
                                className="border-b last:border-0 pb-2 last:pb-0"
                              >
                                <div className="flex justify-between gap-2">
                                  <span>{formatMonth(payment.salaryMonth)}</span>
                                  <strong>{money(payment.amountPaid)}</strong>
                                </div>
                                <p className={`text-xs ${muted}`}>
                                  {tr("Paid on", "भुगतान की तारीख")}:{" "}
                                  {formatDate(payment.paymentDate)}
                                </p>
                                <p className={`text-xs ${muted}`}>
                                  {tr("Payment method", "भुगतान का तरीका")}:{" "}
                                  {payment.paymentMode || "Cash"}
                                </p>
                              </div>
                            ))
                        )}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  {config.fields.map((field) => (
                    <div
                      key={field.name}
                      className="flex justify-between gap-3 text-sm"
                    >
                      <span className={muted}>{field.label}</span>
                      <span className="font-semibold text-right break-all">
                        {record[field.name] || "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {selectedStaff && !selectedStaff.historyId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={recordPayment}
            className={`w-full max-w-md rounded-2xl border p-6 shadow-xl ${card}`}
          >
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-xl font-bold">
                {tr("Offline Salary Payment", "ऑफलाइन वेतन भुगतान")}
              </h2>

              <button
                type="button"
                onClick={() => setSelectedStaff(null)}
                className="text-2xl text-gray-500"
              >
                ×
              </button>
            </div>

            <p className={`mb-4 ${muted}`}>
              {selectedStaff.name} · {formatMonth(selectedMonthKey)}
            </p>

            <div className="rounded-xl bg-green-500/10 p-3 mb-5">
              <p className="text-sm font-semibold text-green-500">
                {tr(
                  "Manual offline entry — no online payment is processed.",
                  "मैन्युअल ऑफलाइन एंट्री — कोई ऑनलाइन भुगतान नहीं किया जाता।"
                )}
              </p>
            </div>

            <div className="space-y-2 mb-4">
              <label className="font-semibold">
                {tr("Monthly Salary", "मासिक वेतन")}
              </label>
              <p>{money(selectedStaff.salary)}</p>
            </div>

            <div className="space-y-2 mb-4">
              <label className="font-semibold">
                {tr("Already Paid", "पहले दिया गया")}
              </label>
              <p className="text-green-500 font-semibold">
                {money(getPaidAmount(selectedStaff.id))}
              </p>
            </div>

            <div className="space-y-2 mb-4">
              <label className="font-semibold">
                {tr("Remaining Salary", "बाकी वेतन")}
              </label>
              <p className="text-red-500 font-semibold">
                {money(Math.max(
                  0,
                  Number(selectedStaff.salary) - getPaidAmount(selectedStaff.id)
                ))}
              </p>
            </div>

            <div className="mb-4">
              <label className="block font-semibold mb-2">
                {tr("Amount Paid (₹)", "दिया गया वेतन (₹)")}
              </label>
              <input
                type="number"
                min="0.01"
                max={Math.max(
                  0,
                  Number(selectedStaff.salary) - getPaidAmount(selectedStaff.id)
                )}
                step="0.01"
                required
                value={paymentForm.amountPaid}
                onChange={(event) =>
                  setPaymentForm((old) => ({
                    ...old,
                    amountPaid: event.target.value,
                  }))
                }
                className={inputClass}
                placeholder={tr("Enter amount", "राशि दर्ज करें")}
              />
            </div>

            <div className="mb-4">
              <label className="block font-semibold mb-2">
                {tr("Payment Date", "भुगतान की तारीख")}
              </label>
              <input
                type="date"
                required
                value={paymentForm.paymentDate}
                onChange={(event) =>
                  setPaymentForm((old) => ({
                    ...old,
                    paymentDate: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </div>

            <div className="mb-6">
              <label className="block font-semibold mb-2">
                {tr("Payment Method", "भुगतान का तरीका")}
              </label>
              <select
                value={paymentForm.paymentMode}
                onChange={(event) =>
                  setPaymentForm((old) => ({
                    ...old,
                    paymentMode: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="Cash">{tr("Cash", "नकद")}</option>
                <option value="Bank Transfer">{tr("Bank Transfer", "बैंक ट्रांसफर")}</option>
                <option value="UPI">UPI</option>
                <option value="Other">{tr("Other", "अन्य")}</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-xl font-semibold"
            >
              {tr("Save Offline Payment", "ऑफलाइन भुगतान सेव करें")}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
