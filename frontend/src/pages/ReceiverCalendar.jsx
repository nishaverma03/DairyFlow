import { useEffect, useState, useRef } from "react";
import { apiRequest } from "../api/dairyApi.js";
import { useLanguage } from "../context/LanguageContext.jsx";

// Hindi text for this page (works even if the global dictionary lacks it).
const calendarHi = {
  "← Back to Milk Receivers": "← दूध प्राप्तकर्ताओं पर वापस जाएं",
  "Attendance Calendar": "उपस्थिति कैलेंडर",
  "Regular milk quantity": "सामान्य दूध की मात्रा",
  "L": "लीटर",
  "← Previous": "← पिछला",
  "Next →": "अगला →",
  "Present": "उपस्थित",
  "Absent": "अनुपस्थित",
  "Unmarked": "चिह्नित नहीं",
  "Not marked / Future": "चिह्नित नहीं / आगामी",
  "Loading attendance...": "उपस्थिति लोड हो रही है...",
  "Saving...": "सहेजा जा रहा है...",
  "Future date": "आगामी तारीख",
  "Click to mark Absent": "अनुपस्थित चिह्नित करने के लिए क्लिक करें",
  "Click to clear attendance": "उपस्थिति हटाने के लिए क्लिक करें",
  "Click to mark Present": "उपस्थित चिह्नित करने के लिए क्लिक करें",
  "Edit Milk Quantity": "दूध की मात्रा बदलें",
  "Manually change the milk quantity for any date. Changes will affect only the selected date.":
    "किसी भी तारीख की दूध की मात्रा हाथ से बदलें। बदलाव केवल चुनी गई तारीख पर लागू होंगे।",
  "Select Date": "तारीख चुनें",
  "Selected Customer": "चुना गया ग्राहक",
  "Selected Date": "चुनी गई तारीख",
  "Current attendance": "वर्तमान उपस्थिति",
  "Milk Quantity (Litres)": "दूध की मात्रा (लीटर)",
  "Enter milk quantity": "दूध की मात्रा दर्ज करें",
  "Changing this quantity will not change the customer's regular milk quantity.":
    "इस मात्रा को बदलने से ग्राहक की सामान्य दूध की मात्रा नहीं बदलेगी।",
  "Save Milk Quantity": "दूध की मात्रा सहेजें",
  "Updating...": "अपडेट हो रहा है...",
  "No date selected": "कोई तारीख नहीं चुनी गई",
  "Select a date above to manually edit its milk quantity.":
    "दूध की मात्रा बदलने के लिए ऊपर से तारीख चुनें।",
  "White dates are unmarked. Click a date to mark Present (green), then Absent (red), then clear it (white). Unmarked dates automatically become Absent after the 24-hour grace period following the end of the date.":
    "सफेद तारीखें चिह्नित नहीं हैं। किसी तारीख पर क्लिक करके उपस्थित (हरा), फिर अनुपस्थित (लाल) चिह्नित करें, और फिर हटाने के लिए दोबारा क्लिक करें (सफेद)। चिह्नित न की गई तारीखें, तारीख खत्म होने के 24 घंटे की छूट अवधि के बाद अपने आप अनुपस्थित हो जाती हैं।",

  // Messages
  "Please select a date.": "कृपया तारीख चुनें।",
  "Please enter a valid quantity greater than zero.":
    "कृपया शून्य से अधिक मान्य मात्रा दर्ज करें।",
  "Future dates cannot be edited.": "आगामी तारीखों में बदलाव नहीं किया जा सकता।",
  "Unable to load attendance.": "उपस्थिति लोड नहीं हो सकी।",
  "Unable to update attendance.": "उपस्थिति अपडेट नहीं हो सकी।",
  "Unable to update milk quantity.": "दूध की मात्रा अपडेट नहीं हो सकी।",
  "Automatic marking failed for": "स्वचालित चिह्नांकन विफल रहा:",
  "Please try again.": "कृपया दोबारा प्रयास करें।",
  "Milk quantity updated to": "दूध की मात्रा अपडेट हुई:",

  // Weekdays
  "Sun": "रवि",
  "Mon": "सोम",
  "Tue": "मंगल",
  "Wed": "बुध",
  "Thu": "गुरु",
  "Fri": "शुक्र",
  "Sat": "शनि",

  // Months
  "January": "जनवरी",
  "February": "फ़रवरी",
  "March": "मार्च",
  "April": "अप्रैल",
  "May": "मई",
  "June": "जून",
  "July": "जुलाई",
  "August": "अगस्त",
  "September": "सितंबर",
  "October": "अक्टूबर",
  "November": "नवंबर",
  "December": "दिसंबर",
};


const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function ReceiverCalendar({
  setPage,
  selectedCustomer,
  calendarMonth,
  setCalendarMonth,
  dateKey,
}) {
  const ctx = useLanguage();

  // Detect Hindi: use the context's language value if it has one,
  // otherwise check whether the global dictionary translates a known word.
  const langCode = String(ctx.language ?? ctx.lang ?? ctx.locale ?? "").toLowerCase();
  const isHindi =
    langCode.startsWith("hi") ||
    langCode.includes("हिन्दी") ||
    ctx.t("Present") !== "Present";

  const t = (text) =>
    isHindi && calendarHi[text] ? calendarHi[text] : ctx.t(text);

  // Always-current translator for async code (effects, API callbacks).
  const tRef = useRef(t);
  tRef.current = t;

  const statusLabel = (status) =>
    status === "Present"
      ? t("Present")
      : status === "Absent"
      ? t("Absent")
      : t("Unmarked");

  const formatLongDate = (isoDate) => {
    const d = new Date(`${isoDate}T00:00:00`);
    return `${d.getDate()} ${t(MONTHS[d.getMonth()])} ${d.getFullYear()}`;
  };

  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todayKey = dateKey(today);
  const scope = `${selectedCustomer.id}-${year}-${month}`;

  const [records, setRecords] = useState({});
  const [loading, setLoading] = useState(true);
  const [attendanceLoaded, setAttendanceLoaded] = useState(false);
  const [savingDates, setSavingDates] = useState([]);
  const [editDate, setEditDate] = useState("");
  const [editQuantity, setEditQuantity] = useState("");
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const recordsRef = useRef({});
  const savingRef = useRef(new Set());
  const autoProcessedRef = useRef(new Set());
  const currentScopeRef = useRef(scope);

  currentScopeRef.current = scope;
  recordsRef.current = records;

  // -----------------------------------------
  // HELPERS
  // -----------------------------------------

  const startSaving = (key) => {
    if (savingRef.current.has(key)) return false;

    savingRef.current.add(key);

    setSavingDates((previous) =>
      previous.includes(key) ? previous : [...previous, key]
    );

    return true;
  };

  const stopSaving = (key) => {
    savingRef.current.delete(key);

    setSavingDates((previous) =>
      previous.filter((item) => item !== key)
    );
  };

  // Normalize backend date formats.
  // Backend may return:
  // "2026-12-01", "2026-12-01T00:00:00", or 1.

  const normalizeRecordDate = (value) => {
    if (typeof value === "number" || /^\d{1,2}$/.test(String(value))) {
      const dayNumber = Number(value);

      if (dayNumber >= 1 && dayNumber <= daysInMonth) {
        return dateKey(new Date(year, month, dayNumber));
      }
    }

    const valueString = String(value ?? "");

    if (/^\d{4}-\d{2}-\d{2}/.test(valueString)) {
      return valueString.slice(0, 10);
    }

    return "";
  };

  // -----------------------------------------
  // LOAD ATTENDANCE
  // -----------------------------------------

  useEffect(() => {
    let cancelled = false;

    async function loadAttendance() {
      setLoading(true);
      setAttendanceLoaded(false);
      setError("");
      setSuccess("");
      setRecords({});
      recordsRef.current = {};

      try {
        const data = await apiRequest(
          `/api/customers/${selectedCustomer.id}/attendance/${year}/${month + 1}`
        );

        const attendanceList = Array.isArray(data)
          ? data
          : data?.records || [];

        const loadedRecords = {};

        attendanceList.forEach((record) => {
          const key = normalizeRecordDate(record.day);

          if (!key) return;

          const normalizedStatus =
            String(record.status || "").toLowerCase() === "present"
              ? "Present"
              : String(record.status || "").toLowerCase() === "absent"
              ? "Absent"
              : null;

          // Ignore records with unknown status.
          if (!normalizedStatus) return;

          loadedRecords[key] = {
            status: normalizedStatus,
            milk: Number(record.milk ?? 0),
            rate: record.rate,
          };
        });

        if (!cancelled) {
          recordsRef.current = loadedRecords;
          setRecords(loadedRecords);
          setAttendanceLoaded(true);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || tRef.current("Unable to load attendance."));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadAttendance();

    return () => {
      cancelled = true;
    };
  }, [selectedCustomer.id, year, month]);

  // -----------------------------------------
  // AUTOMATIC ABSENT
  //
  // Unmarked date:
  // Date ends -> 24 hours grace period ->
  // Automatically saved as Absent.
  //
  // Existing Present/Absent records are preserved.
  // -----------------------------------------

  useEffect(() => {
    if (!attendanceLoaded || loading) return;

    const scopeAtStart = scope;

    async function processUnmarkedDates() {
      const now = new Date();

      for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);
        const key = dateKey(date);
        const uniqueKey = `${selectedCustomer.id}-${key}`;

        // Do not mark future dates.
        if (date > today) continue;

        // Check the latest loaded records.
        if (recordsRef.current[key]) continue;

        // Date ends at midnight after that date.
        // Add 24 hours of grace period.
        const deadline = new Date(year, month, day + 2);

        if (now < deadline) continue;

        // Avoid repeating the same automatic request.
        if (autoProcessedRef.current.has(uniqueKey)) continue;

        if (!startSaving(key)) continue;

        autoProcessedRef.current.add(uniqueKey);

        try {
          const result = await apiRequest(
            `/api/customers/${selectedCustomer.id}/attendance/${key}`,
            {
              method: "PUT",
              body: JSON.stringify({
                status: "Absent",
                milk: null,
              }),
            }
          );

          const savedRecord = {
            status: result?.status || "Absent",
            milk: 0,
            rate: result?.rate ?? selectedCustomer.rate,
          };

          // Only update the displayed calendar if the
          // customer/month is still the one being viewed.
          if (currentScopeRef.current === scopeAtStart) {
            recordsRef.current = {
              ...recordsRef.current,
              [key]: savedRecord,
            };

            setRecords((previous) => ({
              ...previous,
              [key]: savedRecord,
            }));
          }
        } catch (err) {
          autoProcessedRef.current.delete(uniqueKey);

          if (currentScopeRef.current === scopeAtStart) {
            setError(
              `${tRef.current("Automatic marking failed for")} ${key}: ${
                err.message || tRef.current("Please try again.")
              }`
            );
          }
        } finally {
          stopSaving(key);
        }
      }
    }

    processUnmarkedDates();
  }, [
    attendanceLoaded,
    loading,
    selectedCustomer.id,
    selectedCustomer.rate,
    year,
    month,
    daysInMonth,
    dateKey,
  ]);

  // -----------------------------------------
  // SUMMARY
  // -----------------------------------------

  let presentCount = 0;
  let absentCount = 0;
  let unmarkedCount = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const key = dateKey(new Date(year, month, day));
    const record = records[key];

    if (record?.status === "Present") {
      presentCount++;
    } else if (record?.status === "Absent") {
      absentCount++;
    } else {
      unmarkedCount++;
    }
  }

  // -----------------------------------------
  // CALENDAR CELLS
  // -----------------------------------------

  const cells = [];

  for (let i = 0; i < firstDay; i++) {
    cells.push(null);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(day);
  }

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  // -----------------------------------------
  // CLICK ATTENDANCE
  //
  // WHITE -> GREEN -> RED -> WHITE
  // -----------------------------------------

  async function toggleAttendance(date) {
    const key = dateKey(date);
    const existing = recordsRef.current[key];

    if (date > today || loading || savingRef.current.has(key)) {
      return;
    }

    let nextStatus;

    if (!existing) {
      nextStatus = "Present";
    } else if (existing.status === "Present") {
      nextStatus = "Absent";
    } else {
      nextStatus = "Unmarked";
    }

    if (!startSaving(key)) return;

    setError("");
    setSuccess("");

    // Store the previous record so we can restore it
    // if the server request fails.
    const previousRecord = existing;

    // Optimistically update the UI.
    const optimisticRecord =
      nextStatus === "Unmarked"
        ? null
        : {
            status: nextStatus,
            milk:
              nextStatus === "Present"
                ? Number(selectedCustomer.milk ?? 1)
                : 0,
            rate: existing?.rate ?? selectedCustomer.rate,
          };

    const optimisticRecords = { ...recordsRef.current };

    if (optimisticRecord) {
      optimisticRecords[key] = optimisticRecord;
    } else {
      delete optimisticRecords[key];
    }

    recordsRef.current = optimisticRecords;
    setRecords(optimisticRecords);

    try {
      if (nextStatus === "Unmarked") {
        await apiRequest(
          `/api/customers/${selectedCustomer.id}/attendance/${key}`,
          { method: "DELETE" }
        );
      } else {
        const milk =
          nextStatus === "Present"
            ? Number(selectedCustomer.milk ?? 1)
            : null;

        const result = await apiRequest(
          `/api/customers/${selectedCustomer.id}/attendance/${key}`,
          {
            method: "PUT",
            body: JSON.stringify({
              status: nextStatus,
              milk,
            }),
          }
        );

        const savedRecord = {
          status: result?.status || nextStatus,
          milk: Number(
            result?.milk ?? (nextStatus === "Present" ? milk : 0)
          ),
          rate: result?.rate ?? selectedCustomer.rate,
        };

        recordsRef.current = {
          ...recordsRef.current,
          [key]: savedRecord,
        };

        setRecords((previous) => ({
          ...previous,
          [key]: savedRecord,
        }));
      }
    } catch (err) {
      // Restore the original attendance if the request fails.
      const restoredRecords = { ...recordsRef.current };

      if (previousRecord) {
        restoredRecords[key] = previousRecord;
      } else {
        delete restoredRecords[key];
      }

      recordsRef.current = restoredRecords;
      setRecords(restoredRecords);

      setError(err.message || t("Unable to update attendance."));
    } finally {
      stopSaving(key);
    }
  }

  // -----------------------------------------
  // EDIT MILK QUANTITY
  // -----------------------------------------

  function selectEditDate(value) {
    setEditDate(value);
    setError("");
    setSuccess("");

    if (!value) {
      setEditQuantity("");
      return;
    }

    const existing = recordsRef.current[value];

    setEditQuantity(
      String(
        existing?.status === "Present" && existing.milk > 0
          ? existing.milk
          : selectedCustomer.milk ?? 1
      )
    );
  }

  async function saveManualEdit() {
    if (!editDate) {
      setError(t("Please select a date."));
      return;
    }

    const quantity = Number(editQuantity);

    if (
      !editQuantity ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      setError(t("Please enter a valid quantity greater than zero."));
      return;
    }

    const selectedDate = new Date(`${editDate}T00:00:00`);

    if (selectedDate > today) {
      setError(t("Future dates cannot be edited."));
      return;
    }

    if (!startSaving(editDate)) return;

    setEditing(true);
    setError("");
    setSuccess("");

    try {
      const result = await apiRequest(
        `/api/customers/${selectedCustomer.id}/attendance/${editDate}`,
        {
          method: "PUT",
          body: JSON.stringify({
            status: "Present",
            milk: quantity,
          }),
        }
      );

      const savedRecord = {
        status: result?.status || "Present",
        milk: Number(result?.milk ?? quantity),
        rate: result?.rate ?? selectedCustomer.rate,
      };

      recordsRef.current = {
        ...recordsRef.current,
        [editDate]: savedRecord,
      };

      setRecords((previous) => ({
        ...previous,
        [editDate]: savedRecord,
      }));

      setEditQuantity(String(savedRecord.milk));
      setSuccess(
        `${t("Milk quantity updated to")} ${savedRecord.milk} ${t("L")}.`
      );
    } catch (err) {
      setError(err.message || t("Unable to update milk quantity."));
    } finally {
      stopSaving(editDate);
      setEditing(false);
    }
  }

  // -----------------------------------------
  // UI
  // -----------------------------------------

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-4 py-5 sm:py-8 bg-white text-gray-900 min-h-screen">
      <button
        onClick={() => setPage("Home")}
        className="text-green-600 font-semibold mb-6 hover:text-green-700"
      >
        {t("← Back to Milk Receivers")}
      </button>

      <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 md:p-8 shadow-sm">
        {/* HEADER */}

        <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
              {selectedCustomer.name}
            </h1>

            <p className="text-gray-500">{t("Attendance Calendar")}</p>

            <p className="text-sm mt-1 text-gray-500">
              {t("Regular milk quantity")}: {selectedCustomer.milk} {t("L")}
            </p>
          </div>

          {/* MONTH NAVIGATION */}

          <div className="grid grid-cols-2 sm:flex gap-2 items-center">
            <button
              onClick={() =>
                setCalendarMonth(new Date(year, month - 1, 1))
              }
              className="px-3 py-2 rounded-lg text-sm border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            >
              {t("← Previous")}
            </button>

            <select
              value={month}
              onChange={(e) =>
                setCalendarMonth(
                  new Date(year, Number(e.target.value), 1)
                )
              }
              className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-gray-900 text-sm"
            >
              {MONTHS.map((name, i) => (
                <option key={name} value={i}>
                  {t(name)}
                </option>
              ))}
            </select>

            <select
              value={year}
              onChange={(e) =>
                setCalendarMonth(
                  new Date(Number(e.target.value), month, 1)
                )
              }
              className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-gray-900 text-sm"
            >
              {Array.from({ length: 101 }, (_, i) => 2000 + i).map(
                (y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                )
              )}
            </select>

            <button
              onClick={() =>
                setCalendarMonth(new Date(year, month + 1, 1))
              }
              className="px-3 py-2 rounded-lg text-sm border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            >
              {t("Next →")}
            </button>
          </div>
        </div>

        {/* SUMMARY */}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-6">
          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <p className="text-gray-600">{t("Present")}</p>
            <h3 className="text-2xl font-bold text-green-600">
              {presentCount}
            </h3>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <p className="text-gray-600">{t("Absent")}</p>
            <h3 className="text-2xl font-bold text-red-600">
              {absentCount}
            </h3>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <p className="text-gray-600">{t("Not marked / Future")}</p>
            <h3 className="text-2xl font-bold text-gray-700">
              {unmarkedCount}
            </h3>
          </div>
        </div>

        {/* STATUS MESSAGES */}

        {loading && (
          <p className="text-center text-gray-500 my-4">
            {t("Loading attendance...")}
          </p>
        )}

        {error && (
          <p className="text-red-600 bg-red-50 rounded-lg p-3 mb-4">
            {error}
          </p>
        )}

        {success && (
          <p className="text-green-700 bg-green-50 rounded-lg p-3 mb-4">
            ✓ {success}
          </p>
        )}

        {/* CALENDAR */}

        <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-2 sm:p-4 shadow-sm">
          <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-2 text-center text-[10px] sm:text-xs font-bold uppercase text-gray-500"
              >
                {t(day)}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {cells.map((day, index) => {
              if (!day) {
                return (
                  <div
                    key={`blank-${index}`}
                    className="min-h-[65px] sm:min-h-[95px] rounded-lg"
                  />
                );
              }

              const date = new Date(year, month, day);
              const key = dateKey(date);
              const record = records[key];

              const isPresent = record?.status === "Present";
              const isAbsent = record?.status === "Absent";
              const isFuture = date > today;
              const isToday = key === todayKey;
              const isSaving = savingDates.includes(key);

              return (
                <button
                  key={key}
                  type="button"
                  disabled={isFuture || loading || isSaving}
                  onClick={() => toggleAttendance(date)}
                  title={
                    isFuture
                      ? t("Future date")
                      : isPresent
                      ? t("Click to mark Absent")
                      : isAbsent
                      ? t("Click to clear attendance")
                      : t("Click to mark Present")
                  }
                  className={`min-w-0 min-h-[65px] sm:min-h-[95px] rounded-lg sm:rounded-xl border p-1.5 sm:p-2 flex flex-col items-center justify-center gap-1 text-gray-900 transition-all ${
                    isPresent
                      ? "bg-green-100 border-green-400"
                      : isAbsent
                      ? "bg-red-100 border-red-400"
                      : "bg-white border-gray-200"
                  } ${
                    isToday
                      ? "ring-2 ring-inset ring-blue-400"
                      : ""
                  } ${
                    isFuture
                      ? "cursor-not-allowed opacity-60"
                      : "cursor-pointer hover:shadow-md hover:brightness-95"
                  }`}
                >
                  <span className="text-xs sm:text-sm font-semibold text-gray-800">
                    {day}
                  </span>

                  {isSaving ? (
                    <span className="text-[10px] text-gray-600">
                      {t("Saving...")}
                    </span>
                  ) : isPresent ? (
                    <>
                      <span className="w-6 h-6 rounded-full bg-green-200 text-green-800 border border-green-400 flex items-center justify-center text-xs font-bold">
                        P
                      </span>

                      <span className="text-[10px] font-semibold text-green-800">
                        {record.milk} {t("L")}
                      </span>
                    </>
                  ) : isAbsent ? (
                    <span className="w-6 h-6 rounded-full bg-red-200 text-red-800 border border-red-400 flex items-center justify-center text-xs font-bold">
                      A
                    </span>
                  ) : (
                    <span className="h-6" />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* QUANTITY EDITOR */}

        <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 shadow-sm">
          <div className="mb-5">
            <h2 className="text-xl font-bold text-gray-900">
              {t("Edit Milk Quantity")}
            </h2>

            <p className="text-sm text-gray-500 mt-1">
              {t(
                "Manually change the milk quantity for any date. Changes will affect only the selected date."
              )}
            </p>
          </div>

          <div className="space-y-5">
            <div>
              <label className="block text-sm font-semibold mb-2 text-gray-800">
                {t("Select Date")}
              </label>

              <input
                type="date"
                value={editDate}
                max={todayKey}
                onChange={(e) => selectEditDate(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-300 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>

            {editDate && (
              <>
                <div className="rounded-xl bg-green-50 border border-green-100 p-4">
                  <p className="text-xs font-medium text-gray-500 uppercase">
                    {t("Selected Customer")}
                  </p>

                  <p className="font-bold text-gray-900 mt-1">
                    {selectedCustomer.name}
                  </p>

                  <p className="text-xs font-medium text-gray-500 uppercase mt-3">
                    {t("Selected Date")}
                  </p>

                  <p className="font-bold text-green-700 mt-1">
                    {formatLongDate(editDate)}
                  </p>

                  <p className="text-xs text-gray-500 mt-2">
                    {t("Current attendance")}:{" "}
                    {statusLabel(records[editDate]?.status)}
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2 text-gray-800">
                    {t("Milk Quantity (Litres)")}
                  </label>

                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={editQuantity}
                    onChange={(e) => {
                      setEditQuantity(e.target.value);
                      setError("");
                      setSuccess("");
                    }}
                    disabled={editing}
                    placeholder={t("Enter milk quantity")}
                    className="w-full px-4 py-3 rounded-xl border border-gray-300 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500"
                  />

                  <p className="text-xs text-gray-500 mt-2">
                    {t("Regular milk quantity")}: {selectedCustomer.milk}{" "}
                    {t("L")}.{" "}
                    {t(
                      "Changing this quantity will not change the customer's regular milk quantity."
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={saveManualEdit}
                  disabled={
                    editing ||
                    loading ||
                    savingDates.includes(editDate)
                  }
                  className="w-full py-3 rounded-xl bg-green-600 text-white font-bold hover:bg-green-700 disabled:opacity-50 transition"
                >
                  {editing ? t("Updating...") : t("Save Milk Quantity")}
                </button>
              </>
            )}

            {!editDate && (
              <div className="rounded-xl bg-gray-50 border border-dashed border-gray-300 p-6 text-center">
                <div className="text-3xl mb-3">🥛</div>

                <p className="text-gray-700 font-semibold">
                  {t("No date selected")}
                </p>

                <p className="text-sm text-gray-500 mt-1">
                  {t("Select a date above to manually edit its milk quantity.")}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* LEGEND */}

        <div className="flex flex-wrap gap-4 mt-6 text-sm text-gray-600">
          <span className="flex items-center gap-2">
            <span className="w-4 h-4 rounded bg-green-100 border border-green-400 inline-block" />
            {t("Present")}
          </span>

          <span className="flex items-center gap-2">
            <span className="w-4 h-4 rounded bg-red-100 border border-red-400 inline-block" />
            {t("Absent")}
          </span>

          <span className="flex items-center gap-2">
            <span className="w-4 h-4 rounded border border-gray-200 bg-white inline-block" />
            {t("Unmarked")}
          </span>
        </div>

        <p className="mt-4 text-sm text-gray-500">
          {t(
            "White dates are unmarked. Click a date to mark Present (green), then Absent (red), then clear it (white). Unmarked dates automatically become Absent after the 24-hour grace period following the end of the date."
          )}
        </p>
      </div>
    </div>
  );
}
