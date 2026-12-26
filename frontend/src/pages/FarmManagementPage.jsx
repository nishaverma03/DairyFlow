
import { useEffect, useState } from "react";
import { useLanguage } from "../context/LanguageContext.jsx";

const STAFF_STORAGE_KEY = "dairyflow_staff_records";
const STAFF_PAYMENTS_KEY = "dairyflow_staff_salary_payments";
const STAFF_SALARY_MONTHS_KEY = "dairyflow_staff_salary_months";

const makeId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const localDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const readStorage = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return value ?? fallback;
  } catch {
    return fallback;
  }
};

export default function FarmManagementPage({
  page,
  setPage,
  dark,
  bg,
  card,
  muted,
}) {
  const { t } = useLanguage();
  const isHindi = t("Home") !== "Home";
  const tr = (english, hindi) => (isHindi ? hindi : english);

  const isStaff = page === "FarmStaff";
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = String(today.getMonth() + 1).padStart(2, "0");
  const todayKey = localDateKey(today);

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
        {
          name: "quantity",
          label: tr("Quantity (kg)", "मात्रा (किलो)"),
          type: "number",
        },
        {
          name: "feedingDate",
          label: tr("Expense Date", "खर्च की तारीख"),
          type: "date",
        },
        {
          name: "cost",
          label: tr("Feed Cost (₹)", "चारे का खर्च (₹)"),
          type: "number",
        },
        {
          name: "notes",
          label: tr("Notes", "जानकारी"),
          required: false,
        },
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
        {
          name: "dateGiven",
          label: tr("Date Given", "देने की तारीख"),
          type: "date",
        },
        {
          name: "cost",
          label: tr("Medicine Cost (₹)", "दवाई का खर्च (₹)"),
          type: "number",
        },
        {
          name: "nextDose",
          label: tr("Next Dose Date", "अगली खुराक की तारीख"),
          type: "date",
          required: false,
        },
        {
          name: "vetName",
          label: tr("Veterinarian Name", "पशु चिकित्सक का नाम"),
          required: false,
        },
        {
          name: "notes",
          label: tr("Notes", "जानकारी"),
          required: false,
        },
      ],
    },

    FarmStaff: {
      title: tr("Staff Management", "कर्मचारी प्रबंधन"),
      icon: "👨‍🌾",
      description: tr(
        "Manage staff members and flexible monthly offline salary payments.",
        "कर्मचारियों और उनके मासिक ऑफलाइन वेतन भुगतान का प्रबंधन करें।"
      ),
      storage: STAFF_STORAGE_KEY,
      fields: [
        { name: "name", label: tr("Staff Name", "कर्मचारी का नाम") },
        {
          name: "phone",
          label: tr("Phone Number", "फोन नंबर"),
          required: false,
        },
        {
          name: "duty",
          label: tr("Assigned Duty", "काम"),
          required: false,
        },
        {
          name: "salary",
          label: tr("Monthly Salary (₹)", "मासिक वेतन (₹)"),
          type: "number",
        },
        {
          name: "notes",
          label: tr("Notes", "जानकारी"),
          required: false,
        },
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
        {
          name: "category",
          label: tr("Category", "श्रेणी"),
          required: false,
        },
        {
          name: "quantity",
          label: tr("Available Quantity (kg)", "उपलब्ध मात्रा (किलो)"),
          type: "number",
          required: false,
        },
        {
          name: "purchaseDate",
          label: tr("Purchase Date", "खरीदने की तारीख"),
          type: "date",
        },
        {
          name: "expense",
          label: tr("Purchase Expense (₹)", "खरीद का खर्च (₹)"),
          type: "number",
        },
        {
          name: "supplier",
          label: tr("Supplier Name", "सप्लायर का नाम"),
          required: false,
        },
      ],
    },
  };

  const config = configurations[page];

  const [records, setRecords] = useState([]);
  const [form, setForm] = useState({});
  const [showForm, setShowForm] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState(null);

  const [payments, setPayments] = useState([]);
  const [salaryMonths, setSalaryMonths] = useState({});
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(String(currentYear));
  const [historyStaffId, setHistoryStaffId] = useState("");
  const [paymentModal, setPaymentModal] = useState(null);

  const [paymentForm, setPaymentForm] = useState({
    amountPaid: "",
    paymentDate: todayKey,
    paymentMode: "Cash",
    notes: "",
  });

  const selectedMonthKey = `${selectedYear}-${selectedMonth}`;

  useEffect(() => {
    if (!config) return;

    const savedRecords = readStorage(config.storage, []);
    setRecords(Array.isArray(savedRecords) ? savedRecords : []);
    setForm({});
    setShowForm(false);
    setEditingStaffId(null);

    if (isStaff) {
      const savedPayments = readStorage(STAFF_PAYMENTS_KEY, []);
      const savedSalaryMonths = readStorage(STAFF_SALARY_MONTHS_KEY, {});

      setPayments(Array.isArray(savedPayments) ? savedPayments : []);

      setSalaryMonths(
        savedSalaryMonths && typeof savedSalaryMonths === "object"
          ? savedSalaryMonths
          : {}
      );

      setHistoryStaffId("");
      setPaymentModal(null);
    }
  }, [page]);

  useEffect(() => {
    if (!isStaff || records.length === 0) return;

    setSalaryMonths((previous) => {
      let changed = false;
      const next = { ...previous };

      records.forEach((staff) => {
        const key = `${staff.id}_${selectedMonthKey}`;
        if (next[key] !== undefined) return;

        const oldMonthPayment = payments.find(
          (payment) =>
            String(payment.staffId) === String(staff.id) &&
            payment.salaryMonth === selectedMonthKey &&
            Number.isFinite(Number(payment.salary))
        );

        next[key] = Number(oldMonthPayment?.salary ?? staff.salary ?? 0);
        changed = true;
      });

      return changed ? next : previous;
    });
  }, [isStaff, records, payments, selectedMonthKey]);

  useEffect(() => {
    if (!isStaff) return;

    try {
      localStorage.setItem(
        STAFF_SALARY_MONTHS_KEY,
        JSON.stringify(salaryMonths)
      );
    } catch {
      alert(
        tr(
          "Unable to save monthly salary records.",
          "मासिक वेतन रिकॉर्ड सेव नहीं हो पाया।"
        )
      );
    }
  }, [isStaff, salaryMonths]);

  if (!config) return null;

  const saveRecords = (updatedRecords) => {
    try {
      localStorage.setItem(config.storage, JSON.stringify(updatedRecords));
      setRecords(updatedRecords);
    } catch {
      alert(
        tr(
          "Unable to save records. Browser storage may be full.",
          "रिकॉर्ड सेव नहीं हो पाया। ब्राउज़र स्टोरेज भरा हो सकता है।"
        )
      );
    }
  };

  const savePayments = (updatedPayments) => {
    try {
      localStorage.setItem(
        STAFF_PAYMENTS_KEY,
        JSON.stringify(updatedPayments)
      );
      setPayments(updatedPayments);
    } catch {
      alert(
        tr(
          "Unable to save payment records.",
          "भुगतान का रिकॉर्ड सेव नहीं हो पाया।"
        )
      );
    }
  };

  const saveSalaryMonths = (updated) => {
    try {
      localStorage.setItem(
        STAFF_SALARY_MONTHS_KEY,
        JSON.stringify(updated)
      );
      setSalaryMonths(updated);
    } catch {
      alert(
        tr(
          "Unable to save monthly salary records.",
          "मासिक वेतन रिकॉर्ड सेव नहीं हो पाया।"
        )
      );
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
      alert(
        `${tr("Please enter", "कृपया दर्ज करें")} ${emptyField.label}`
      );
      return;
    }

    if (isStaff) {
      if (form.phone && !/^\d{10}$/.test(form.phone)) {
        alert(
          tr(
            "Enter a valid 10-digit phone number.",
            "सही 10 अंकों का फोन नंबर दर्ज करें।"
          )
        );
        return;
      }

      if (
        !Number.isFinite(Number(form.salary)) ||
        Number(form.salary) <= 0
      ) {
        alert(
          tr(
            "Enter a valid monthly salary.",
            "सही मासिक वेतन दर्ज करें।"
          )
        );
        return;
      }
    }

    if (editingStaffId) {
      const updated = records.map((record) =>
        String(record.id) === String(editingStaffId)
          ? {
              ...record,
              ...form,
              salary: Number(form.salary),
              updatedAt: new Date().toISOString(),
            }
          : record
      );

      saveRecords(updated);

      if (
        isStaff &&
        getPaidAmount(editingStaffId, selectedMonthKey) === 0
      ) {
        saveSalaryMonths({
          ...salaryMonths,
          [monthSalaryKey(editingStaffId, selectedMonthKey)]: Number(
            form.salary
          ),
        });
      }

      setEditingStaffId(null);
    } else {
      const newRecord = {
        ...form,
        ...(isStaff ? { salary: Number(form.salary) } : {}),
        id: makeId(),
        createdAt: new Date().toISOString(),
      };

      saveRecords([newRecord, ...records]);
    }

    setForm({});
    setShowForm(false);

    alert(
      tr(
        "Record saved successfully!",
        "रिकॉर्ड सफलतापूर्वक सेव हो गया!"
      )
    );
  };

  const startEditStaff = (staff) => {
    setEditingStaffId(staff.id);

    setForm({
      name: staff.name || "",
      phone: staff.phone || "",
      duty: staff.duty || "",
      salary: String(staff.salary ?? ""),
      notes: staff.notes || "",
    });

    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteRecord = (id) => {
    if (
      !window.confirm(
        tr(
          "Delete this record?",
          "क्या यह रिकॉर्ड हटाना चाहते हैं?"
        )
      )
    ) {
      return;
    }

    saveRecords(
      records.filter((record) => String(record.id) !== String(id))
    );

    if (isStaff) {
      // Keep historical salary payment entries for audit/history recovery.
      if (String(historyStaffId) === String(id)) {
        setHistoryStaffId("");
      }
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

    return new Date(
      Number(year),
      Number(month) - 1,
      1
    ).toLocaleDateString(isHindi ? "hi-IN" : "en-IN", {
      month: "long",
      year: "numeric",
    });
  };

  const money = (amount) =>
    `₹${Number(amount || 0).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;

  const monthSalaryKey = (staffId, monthKey) =>
    `${staffId}_${monthKey}`;

  const getSalaryForMonth = (
    staff,
    monthKey = selectedMonthKey
  ) => {
    const stored = salaryMonths[monthSalaryKey(staff.id, monthKey)];

    if (stored !== undefined && Number.isFinite(Number(stored))) {
      return Number(stored);
    }

    const historicalPayment = payments.find(
      (payment) =>
        String(payment.staffId) === String(staff.id) &&
        payment.salaryMonth === monthKey &&
        Number.isFinite(Number(payment.salary))
    );

    return Number(
      historicalPayment?.salary ?? staff.salary ?? 0
    );
  };

  const paymentsForMonth = (
    staffId,
    monthKey = selectedMonthKey
  ) =>
    payments.filter(
      (payment) =>
        String(payment.staffId) === String(staffId) &&
        payment.salaryMonth === monthKey
    );

  const getPaidAmount = (
    staffId,
    monthKey = selectedMonthKey,
    excludingPaymentId = null
  ) =>
    paymentsForMonth(staffId, monthKey)
      .filter((payment) => payment.id !== excludingPaymentId)
      .reduce(
        (total, payment) =>
          total + Number(payment.amountPaid || 0),
        0
      );

  const getStatus = (staff, monthKey = selectedMonthKey) => {
    const salary = getSalaryForMonth(staff, monthKey);
    const paid = getPaidAmount(staff.id, monthKey);

    if (paid >= salary && salary > 0) {
      return tr("Fully Paid", "पूरा भुगतान");
    }

    if (paid > 0) {
      return tr("Partially Paid", "आंशिक भुगतान");
    }

    return tr("Unpaid", "भुगतान बाकी");
  };

  const openPaymentForm = (
    staff,
    date = todayKey,
    payment = null
  ) => {
    setPaymentForm({
      amountPaid: payment ? String(payment.amountPaid) : "",
      paymentDate: payment?.paymentDate || date,
      paymentMode: payment?.paymentMode || "Cash",
      notes: payment?.notes || "",
    });

    setPaymentModal({
      staff,
      paymentId: payment?.id || null,
      salaryMonth: payment?.salaryMonth || selectedMonthKey,
    });
  };

  const closePaymentForm = () => {
    setPaymentModal(null);

    setPaymentForm({
      amountPaid: "",
      paymentDate: todayKey,
      paymentMode: "Cash",
      notes: "",
    });
  };

  const recordPayment = (event) => {
    event.preventDefault();

    if (!paymentModal?.staff) return;

    const staff = paymentModal.staff;
    const amount = Number(paymentForm.amountPaid);
    const paymentMonthKey =
      paymentModal.salaryMonth || selectedMonthKey;

    const salary = getSalaryForMonth(staff, paymentMonthKey);
    const editingId = paymentModal.paymentId;

    const alreadyPaid = getPaidAmount(
      staff.id,
      paymentMonthKey,
      editingId
    );

    const remaining = Math.max(0, salary - alreadyPaid);

    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > remaining
    ) {
      alert(
        `${tr(
          "Enter an amount up to",
          "कृपया अधिकतम राशि दर्ज करें"
        )}: ${money(remaining)}`
      );
      return;
    }

    if (
      !paymentForm.paymentDate ||
      !paymentForm.paymentDate.startsWith(`${paymentMonthKey}-`)
    ) {
      alert(
        tr(
          "Choose a payment date within the selected salary month.",
          "चुने गए वेतन महीने के अंदर की भुगतान तारीख चुनें।"
        )
      );
      return;
    }

    const paymentData = {
      staffId: staff.id,
      staffName: staff.name,
      salaryMonth: paymentMonthKey,
      salary,
      amountPaid: amount,
      paymentDate: paymentForm.paymentDate,
      paymentMode: paymentForm.paymentMode,
      paymentType: "Offline",
      notes: paymentForm.notes.trim(),
      updatedAt: new Date().toISOString(),
    };

    let updatedPayments;

    if (editingId) {
      updatedPayments = payments.map((payment) =>
        payment.id === editingId
          ? { ...payment, ...paymentData }
          : payment
      );
    } else {
      updatedPayments = [
        {
          id: makeId(),
          ...paymentData,
          createdAt: new Date().toISOString(),
        },
        ...payments,
      ];
    }

    const salaryKey = monthSalaryKey(
      staff.id,
      paymentMonthKey
    );

    const updatedSalaryMonths = {
      ...salaryMonths,
      [salaryKey]: salary,
    };

    savePayments(updatedPayments);
    saveSalaryMonths(updatedSalaryMonths);
    closePaymentForm();
  };

  const deletePayment = (payment) => {
    if (
      !window.confirm(
        tr(
          `Delete the payment of ${money(
            payment.amountPaid
          )} made on ${formatDate(payment.paymentDate)}?`,
          `${formatDate(payment.paymentDate)} को किया गया ${money(
            payment.amountPaid
          )} का भुगतान हटाएँ?`
        )
      )
    ) {
      return;
    }

    savePayments(
      payments.filter((item) => item.id !== payment.id)
    );
  };

  const totalSalary = records.reduce(
    (total, staff) =>
      total + getSalaryForMonth(staff, selectedMonthKey),
    0
  );

  const inputClass = `w-full rounded-xl border px-4 py-3 outline-none focus:ring-2 focus:ring-green-500 ${
    dark
      ? "bg-gray-800 border-gray-700 text-white"
      : "bg-white border-gray-200 text-gray-900"
  }`;

  const previousMonthPending = (staff) => {
    const months = new Set([
      ...Object.keys(salaryMonths)
        .filter((key) => key.startsWith(`${staff.id}_`))
        .map((key) =>
          key.slice(String(staff.id).length + 1)
        ),
      ...payments
        .filter(
          (payment) =>
            String(payment.staffId) === String(staff.id)
        )
        .map((payment) => payment.salaryMonth),
    ]);

    return [...months]
      .filter(
        (monthKey) =>
          monthKey && monthKey < selectedMonthKey
      )
      .sort()
      .map((monthKey) => {
        const salary = getSalaryForMonth(staff, monthKey);
        const paid = getPaidAmount(staff.id, monthKey);

        return {
          monthKey,
          salary,
          paid,
          remaining: Math.max(0, salary - paid),
        };
      })
      .filter((item) => item.remaining > 0);
  };

  const statusBadge = (staff) => {
    const status = getStatus(staff);

    const style =
      status === tr("Fully Paid", "पूरा भुगतान")
        ? "bg-green-500/10 text-green-500"
        : status === tr("Partially Paid", "आंशिक भुगतान")
          ? "bg-yellow-500/10 text-yellow-500"
          : "bg-red-500/10 text-red-500";

    return (
      <span
        className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${style}`}
      >
        {status}
      </span>
    );
  };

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

        <h1 className="text-3xl font-bold">
          {config.title}
        </h1>

        <p className={`mt-2 ${muted}`}>
          {config.description}
        </p>

        {!isStaff && (
          <p className={`mt-4 ${muted}`}>
            {tr("Total Records", "कुल रिकॉर्ड")}:{" "}
            <strong>{records.length}</strong>
          </p>
        )}
      </div>

      {isStaff && (
        <section className={`mt-7 rounded-2xl border p-5 ${card}`}>
          <h2 className="text-xl font-bold mb-4">
            {tr("Salary Overview", "वेतन सारांश")}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div
              className={`rounded-xl border p-5 ${
                dark
                  ? "border-gray-700 bg-gray-800"
                  : "border-gray-100 bg-gray-50"
              }`}
            >
              <p className={muted}>
                {tr("Total Staff", "कुल कर्मचारी")}
              </p>

              <h3 className="text-2xl font-bold mt-2">
                {records.length}
              </h3>
            </div>

            <div
              className={`rounded-xl border p-5 ${
                dark
                  ? "border-gray-700 bg-gray-800"
                  : "border-gray-100 bg-gray-50"
              }`}
            >
              <p className={muted}>
                {tr("Monthly Salary Expense", "मासिक वेतन खर्च")}
              </p>

              <h3 className="text-2xl font-bold mt-2">
                {money(totalSalary)}
              </h3>

              <p className={`text-xs mt-1 ${muted}`}>
                {formatMonth(selectedMonthKey)}
              </p>
            </div>
          </div>
        </section>
      )}

      <div className="flex flex-wrap justify-between items-center gap-4 mt-8 mb-5">
        <h2 className="text-2xl font-bold">
          {showForm
            ? editingStaffId
              ? tr("Edit Staff Details", "कर्मचारी की जानकारी एडिट करें")
              : tr("Add New Record", "नया रिकॉर्ड जोड़ें")
            : isStaff
              ? tr("Staff Members", "कर्मचारी")
              : tr("Saved Records", "सेव किए गए रिकॉर्ड")}
        </h2>

        <button
          onClick={() => {
            setShowForm(!showForm);
            setForm({});
            setEditingStaffId(null);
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
                  min={
                    field.type === "number" ? "0" : undefined
                  }
                  step={
                    field.type === "number" ? "any" : undefined
                  }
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
            {editingStaffId
              ? tr("Update Staff", "कर्मचारी अपडेट करें")
              : tr("Save Record", "रिकॉर्ड सेव करें")}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {records.length === 0 ? (
          <div
            className={`col-span-full rounded-2xl border p-10 text-center ${card}`}
          >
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

                <div className="flex items-center gap-3">
                  {isStaff && (
                    <button
                      onClick={() => startEditStaff(record)}
                      className="text-blue-500 font-semibold text-sm"
                    >
                      {tr("Edit", "एडिट")}
                    </button>
                  )}

                  <button
                    onClick={() => deleteRecord(record.id)}
                    className="text-red-500 font-semibold text-sm"
                  >
                    {tr("Delete", "हटाएँ")}
                  </button>
                </div>
              </div>

              {isStaff ? (
                <>
                  <h3 className="text-xl font-bold">
                    {record.name}
                  </h3>

                  <div className="space-y-3 mt-4 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className={muted}>
                        {tr("Phone", "फोन")}
                      </span>
                      <span className="font-semibold">
                        {record.phone || "—"}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className={muted}>
                        {tr("Duty", "काम")}
                      </span>
                      <span className="font-semibold">
                        {record.duty || "—"}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className={muted}>
                        {tr("Monthly Salary", "मासिक वेतन")}
                      </span>
                      <span className="font-semibold">
                        {money(record.salary)}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className={muted}>
                        {tr("Paid This Month", "इस महीने दिया")}
                      </span>
                      <span className="font-semibold text-green-500">
                        {money(getPaidAmount(record.id))}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className={muted}>
                        {tr("Remaining This Month", "इस महीने बाकी")}
                      </span>
                      <span className="font-semibold text-red-500">
                        {money(
                          Math.max(
                            0,
                            getSalaryForMonth(record) -
                              getPaidAmount(record.id)
                          )
                        )}
                      </span>
                    </div>

                    <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t">
                      {statusBadge(record)}

                      <button
                        type="button"
                        onClick={() =>
                          openPaymentForm(
                            record,
                            todayKey.startsWith(`${selectedMonthKey}-`)
                              ? todayKey
                              : `${selectedMonthKey}-01`
                          )
                        }
                        disabled={
                          getPaidAmount(record.id) >=
                          getSalaryForMonth(record)
                        }
                        className="rounded-lg bg-green-600 hover:bg-green-700 disabled:opacity-40 text-white px-3 py-2 text-sm font-semibold"
                      >
                        + {tr("Record Payment", "भुगतान दर्ज करें")}
                      </button>
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          setHistoryStaffId(
                            historyStaffId === String(record.id)
                              ? ""
                              : String(record.id)
                          )
                        }
                        className="text-green-500 font-semibold text-sm hover:underline"
                      >
                        {historyStaffId === String(record.id)
                          ? tr(
                              "Hide Payment History",
                              "भुगतान इतिहास छिपाएँ"
                            )
                          : tr(
                              "View Payment History",
                              "भुगतान इतिहास देखें"
                            )}
                      </button>
                    </div>

                    {historyStaffId === String(record.id) && (
                      <div className="rounded-xl bg-black/5 dark:bg-white/5 p-3 space-y-3">
                        <p className="font-semibold">
                          {tr(
                            "Complete Payment History",
                            "पूरा भुगतान इतिहास"
                          )}
                        </p>

                        {payments.filter(
                          (payment) =>
                            String(payment.staffId) ===
                            String(record.id)
                        ).length === 0 ? (
                          <p className={muted}>
                            {tr(
                              "No payments recorded yet.",
                              "अभी कोई भुगतान दर्ज नहीं है।"
                            )}
                          </p>
                        ) : (
                          payments
                            .filter(
                              (payment) =>
                                String(payment.staffId) ===
                                String(record.id)
                            )
                            .sort((a, b) =>
                              b.paymentDate.localeCompare(a.paymentDate)
                            )
                            .map((payment) => (
                              <div
                                key={payment.id}
                                className="border-b last:border-0 pb-3 last:pb-0"
                              >
                                <div className="flex justify-between gap-2">
                                  <span className="font-semibold">
                                    {formatMonth(payment.salaryMonth)}
                                  </span>
                                  <strong>
                                    {money(payment.amountPaid)}
                                  </strong>
                                </div>

                                <p className={`text-xs ${muted}`}>
                                  {tr("Paid on", "भुगतान की तारीख")}:{" "}
                                  {formatDate(payment.paymentDate)} ·{" "}
                                  {payment.paymentMode || "Cash"}
                                </p>

                                {payment.notes && (
                                  <p className={`text-xs ${muted}`}>
                                    {payment.notes}
                                  </p>
                                )}

                                <div className="flex gap-2 mt-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedMonth(
                                        payment.salaryMonth.slice(5, 7)
                                      );
                                      setSelectedYear(
                                        payment.salaryMonth.slice(0, 4)
                                      );
                                      openPaymentForm(
                                        record,
                                        payment.paymentDate,
                                        payment
                                      );
                                    }}
                                    className="text-blue-500 text-xs font-semibold"
                                  >
                                    {tr("Edit", "एडिट")}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => deletePayment(payment)}
                                    className="text-red-500 text-xs font-semibold"
                                  >
                                    {tr("Delete", "हटाएँ")}
                                  </button>
                                </div>
                              </div>
                            ))
                        )}
                      </div>
                    )}

                    {previousMonthPending(record).length > 0 && (
                      <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-3">
                        <p className="font-semibold text-yellow-600">
                          {tr(
                            "Previous Month Pending (Separate)",
                            "पिछले महीने का बाकी वेतन (अलग)"
                          )}
                        </p>

                        {previousMonthPending(record).map((item) => (
                          <div
                            key={item.monthKey}
                            className="flex justify-between gap-2 text-xs mt-2"
                          >
                            <span>{formatMonth(item.monthKey)}</span>
                            <strong className="text-yellow-600">
                              {money(item.remaining)}
                            </strong>
                          </div>
                        ))}

                        <p className={`text-xs mt-2 ${muted}`}>
                          {tr(
                            "This amount is not added to the selected month's salary.",
                            "यह राशि चुने गए महीने के वेतन में नहीं जोड़ी जाती।"
                          )}
                        </p>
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
                      <span className={muted}>
                        {field.label}
                      </span>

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

      <section className={`rounded-2xl border p-5 mt-8 ${card}`}>
        <h2 className="font-bold text-lg">Expense reports</h2>

        <p className="my-3">
          The detailed records above are kept on this device. Enter
          reportable costs in Expense Management to save them for your
          dairy and include them in monthly reports.
        </p>

        <button
          onClick={() => setPage("AdminExpenses")}
          className="rounded-xl bg-green-700 text-white px-4 py-3"
        >
          Record an expense
        </button>
      </section>

      {paymentModal?.staff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <form
            onSubmit={recordPayment}
            className={`w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border p-6 shadow-xl ${card}`}
          >
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-xl font-bold">
                {paymentModal.paymentId
                  ? tr(
                      "Edit Offline Payment",
                      "ऑफलाइन भुगतान एडिट करें"
                    )
                  : tr(
                      "Record Offline Payment",
                      "ऑफलाइन भुगतान दर्ज करें"
                    )}
              </h2>

              <button
                type="button"
                onClick={closePaymentForm}
                className="text-2xl text-gray-500"
              >
                ×
              </button>
            </div>

            <p className={`mb-4 ${muted}`}>
              {paymentModal.staff.name} ·{" "}
              {formatMonth(
                paymentModal.salaryMonth || selectedMonthKey
              )}
            </p>

            <div className="rounded-xl bg-green-500/10 p-3 mb-5">
              <p className="text-sm font-semibold text-green-500">
                {tr(
                  "Manual offline entry — no online payment is processed.",
                  "मैन्युअल ऑफलाइन एंट्री — कोई ऑनलाइन भुगतान नहीं किया जाता।"
                )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-5">
              <div>
                <p className={`text-xs ${muted}`}>
                  {tr("Monthly Salary", "मासिक वेतन")}
                </p>
                <p className="font-bold">
                  {money(
                    getSalaryForMonth(
                      paymentModal.staff,
                      paymentModal.salaryMonth || selectedMonthKey
                    )
                  )}
                </p>
              </div>

              <div>
                <p className={`text-xs ${muted}`}>
                  {tr("Already Paid", "पहले दिया गया")}
                </p>
                <p className="font-bold text-green-500">
                  {money(
                    getPaidAmount(
                      paymentModal.staff.id,
                      paymentModal.salaryMonth || selectedMonthKey,
                      paymentModal.paymentId
                    )
                  )}
                </p>
              </div>

              <div className="col-span-2">
                <p className={`text-xs ${muted}`}>
                  {tr(
                    "Remaining After This Entry",
                    "इस एंट्री के बाद बाकी"
                  )}
                </p>

                <p className="font-bold text-red-500">
                  {money(
                    Math.max(
                      0,
                      getSalaryForMonth(
                        paymentModal.staff,
                        paymentModal.salaryMonth || selectedMonthKey
                      ) -
                        getPaidAmount(
                          paymentModal.staff.id,
                          paymentModal.salaryMonth || selectedMonthKey,
                          paymentModal.paymentId
                        )
                    )
                  )}
                </p>
              </div>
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
                  getSalaryForMonth(
                    paymentModal.staff,
                    paymentModal.salaryMonth || selectedMonthKey
                  ) -
                    getPaidAmount(
                      paymentModal.staff.id,
                      paymentModal.salaryMonth || selectedMonthKey,
                      paymentModal.paymentId
                    )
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
                min={`${paymentModal.salaryMonth || selectedMonthKey}-01`}
                max={`${paymentModal.salaryMonth || selectedMonthKey}-${String(
                  new Date(
                    Number(
                      (paymentModal.salaryMonth || selectedMonthKey).slice(
                        0,
                        4
                      )
                    ),
                    Number(
                      (paymentModal.salaryMonth || selectedMonthKey).slice(
                        5,
                        7
                      )
                    ),
                    0
                  ).getDate()
                ).padStart(2, "0")}`}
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

            <div className="mb-4">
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
                <option value="Cash">
                  {tr("Cash", "नकद")}
                </option>
                <option value="Bank Transfer">
                  {tr("Bank Transfer", "बैंक ट्रांसफर")}
                </option>
                <option value="UPI">UPI</option>
                <option value="Other">
                  {tr("Other", "अन्य")}
                </option>
              </select>
            </div>

            <div className="mb-6">
              <label className="block font-semibold mb-2">
                {tr("Notes (Optional)", "नोट्स (वैकल्पिक)")}
              </label>

              <textarea
                rows="2"
                value={paymentForm.notes}
                onChange={(event) =>
                  setPaymentForm((old) => ({
                    ...old,
                    notes: event.target.value,
                  }))
                }
                className={inputClass}
                placeholder={tr(
                  "Add a note if needed",
                  "जरूरत हो तो नोट लिखें"
                )}
              />
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={closePaymentForm}
                className={`flex-1 py-3 rounded-xl font-semibold ${
                  dark ? "bg-gray-700" : "bg-gray-100"
                }`}
              >
                {tr("Cancel", "रद्द करें")}
              </button>

              <button
                type="submit"
                className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 rounded-xl font-semibold"
              >
                {paymentModal.paymentId
                  ? tr("Save Changes", "बदलाव सेव करें")
                  : tr("Save Offline Payment", "ऑफलाइन भुगतान सेव करें")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
