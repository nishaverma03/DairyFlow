
import { useEffect, useState } from "react";
import { apiRequest } from "../api/dairyApi.js";

const ReceiverCalendar = ({
  setPage,
  selectedCustomer,
  calendarMonth,
  setCalendarMonth,
  dateKey,
}) => {
  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [records, setRecords] = useState({});
  const [selectedDate, setSelectedDate] = useState(null);
  const [status, setStatus] = useState("Present");
  const [quantity, setQuantity] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Load attendance from backend
  useEffect(() => {
    let cancelled = false;

    const loadAttendance = async () => {
      setLoading(true);
      setError("");

      try {
        const data = await apiRequest(
          `/api/customers/${selectedCustomer.id}/attendance/${year}/${month + 1}`
        );

        const attendanceList = Array.isArray(data)
          ? data
          : data.records || [];

        const nextRecords = {};

        attendanceList.forEach((record) => {
          const key = String(record.day).slice(0, 10);

          nextRecords[key] = {
            status: record.status,
            milk: Number(record.milk ?? 0),
            rate: record.rate,
          };
        });

        if (!cancelled) {
          setRecords(nextRecords);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load attendance.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadAttendance();

    return () => {
      cancelled = true;
    };
  }, [selectedCustomer.id, year, month]);

  // Attendance counts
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

  // Create calendar cells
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

  // Open attendance editor
  const openEditor = (date) => {
    const key = dateKey(date);
    const existing = records[key];

    setSelectedDate(date);

    setStatus(existing?.status || "Present");

    setQuantity(
      String(
        existing?.status === "Present" && existing.milk > 0
          ? existing.milk
          : selectedCustomer.milk ?? 1
      )
    );

    setError("");
  };

  // Save attendance
  const saveAttendance = async () => {
    if (!selectedDate) return;

    if (
      status === "Present" &&
      (!quantity ||
        !Number.isFinite(Number(quantity)) ||
        Number(quantity) <= 0)
    ) {
      setError("Please enter a valid milk quantity greater than zero.");
      return;
    }

    const key = dateKey(selectedDate);

    setSaving(true);
    setError("");

    try {
      const result = await apiRequest(
        `/api/customers/${selectedCustomer.id}/attendance/${key}`,
        {
          method: "PUT",
          body: JSON.stringify({
            status,
            milk: status === "Present" ? Number(quantity) : null,
          }),
        }
      );

      setRecords((previous) => ({
        ...previous,
        [key]: {
          status: result.status || status,
          milk:
            result.milk ??
            (status === "Present" ? Number(quantity) : 0),
          rate: result.rate ?? selectedCustomer.rate,
        },
      }));

      setSelectedDate(null);
    } catch (err) {
      setError(err.message || "Unable to save attendance.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-4 py-5 sm:py-8 bg-white text-gray-900 min-h-screen">

      {/* Back button */}
      <button
        type="button"
        onClick={() => setPage("Home")}
        className="text-green-600 font-semibold mb-6 hover:text-green-700"
      >
        ← Back to Milk Receivers
      </button>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 md:p-8 shadow-sm">

        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">

          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
              {selectedCustomer.name}
            </h1>

            <p className="text-gray-500">
              Attendance Calendar
            </p>

            <p className="text-sm mt-1 text-gray-500">
              Regular milk quantity: {selectedCustomer.milk} L
            </p>
          </div>

          {/* Month and year selection */}
          <div className="grid grid-cols-2 sm:flex gap-2 items-center">

            <button
              type="button"
              onClick={() =>
                setCalendarMonth(new Date(year, month - 1, 1))
              }
              className="px-3 py-2 rounded-lg text-sm border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            >
              ← Previous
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
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i}>
                  {new Date(2000, i, 1).toLocaleString("en-IN", {
                    month: "long",
                  })}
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
              {Array.from({ length: 101 }, (_, i) => 2000 + i).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                setCalendarMonth(new Date(year, month + 1, 1))
              }
              className="px-3 py-2 rounded-lg text-sm border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            >
              Next →
            </button>

          </div>
        </div>

        {/* Attendance summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-6">

          <div className="rounded-xl border border-gray-200 bg-green-50 p-4">
            <p className="text-green-700">Present</p>
            <h3 className="text-2xl font-bold text-green-700">
              {presentCount}
            </h3>
          </div>

          <div className="rounded-xl border border-gray-200 bg-red-50 p-4">
            <p className="text-red-700">Absent</p>
            <h3 className="text-2xl font-bold text-red-700">
              {absentCount}
            </h3>
          </div>

          <div className="rounded-xl border border-gray-200 bg-gray-100 p-4">
            <p className="text-gray-600">Not marked / Future</p>
            <h3 className="text-2xl font-bold text-gray-700">
              {unmarkedCount}
            </h3>
          </div>

        </div>

        {/* Loading */}
        {loading && (
          <p className="text-center text-gray-500 my-4">
            Loading attendance...
          </p>
        )}

        {/* Error */}
        {error && !selectedDate && (
          <p className="text-red-600 bg-red-50 rounded-lg p-3 mb-4">
            {error}
          </p>
        )}

        {/* Calendar */}
        <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-2 sm:p-4 shadow-sm">

          {/* Weekdays */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
              (day) => (
                <div
                  key={day}
                  className="py-2 text-center text-[10px] sm:text-xs font-bold uppercase text-gray-500"
                >
                  {day}
                </div>
              )
            )}
          </div>

          {/* Calendar dates */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2">

            {cells.map((day, index) => {
              if (!day) {
                return (
                  <div
                    key={`blank-${index}`}
                    className="min-h-[65px] sm:min-h-[95px] rounded-lg"
                    style={{
                      backgroundColor: "#ffffff",
                    }}
                  />
                );
              }

              const date = new Date(year, month, day);
              const key = dateKey(date);
              const record = records[key];

              const isPresent = record?.status === "Present";
              const isAbsent = record?.status === "Absent";
              const isFuture = date > today;

              const isToday =
                date.getFullYear() === today.getFullYear() &&
                date.getMonth() === today.getMonth() &&
                date.getDate() === today.getDate();

              // Exact background color for each attendance state
              const cellBackground = isPresent
                ? "#00c853"
                : isAbsent
                ? "#ff2938"
                : "#ffffff";

              const cellTextColor =
                isPresent || isAbsent ? "#ffffff" : "#1f2937";

              return (
                <button
                  key={key}
                  type="button"
                  disabled={isFuture || loading}
                  onClick={() => openEditor(date)}
                  title={
                    isFuture
                      ? "Future date"
                      : "Click to edit attendance"
                  }
                  style={{
                    backgroundColor: cellBackground,
                    color: cellTextColor,
                    border: isToday
                      ? "2px solid #3b82f6"
                      : "1px solid #e5e7eb",
                    opacity: isFuture ? 0.6 : 1,
                  }}
                  className="min-w-0 min-h-[65px] sm:min-h-[95px] rounded-lg sm:rounded-xl p-1.5 sm:p-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer hover:shadow-sm disabled:cursor-not-allowed"
                >

                  {/* Date number */}
                  <span className="text-xs sm:text-sm font-semibold">
                    {day}
                  </span>

                  {/* Present indicator */}
                  {isPresent && (
                    <>
                      <span className="w-6 h-6 rounded-full bg-green-800 text-white flex items-center justify-center text-xs font-bold">
                        P
                      </span>

                      <span className="text-[10px] font-semibold">
                        {record.milk} L
                      </span>
                    </>
                  )}

                  {/* Absent indicator */}
                  {isAbsent && (
                    <span className="w-6 h-6 rounded-full bg-red-800 text-white flex items-center justify-center text-xs font-bold">
                      A
                    </span>
                  )}

                  {/* Unmarked indicator */}
                  {!isPresent && !isAbsent && (
                    <span className="h-6" />
                  )}

                </button>
              );
            })}

          </div>
        </section>

        {/* Legend */}
        <div className="flex flex-wrap gap-4 mt-6 text-sm text-gray-600">

          <span className="flex items-center gap-2">
            <span
              className="w-4 h-4 rounded inline-block"
              style={{ backgroundColor: "#00c853" }}
            />
            Present
          </span>

          <span className="flex items-center gap-2">
            <span
              className="w-4 h-4 rounded inline-block"
              style={{ backgroundColor: "#ff2938" }}
            />
            Absent
          </span>

          <span className="flex items-center gap-2">
            <span
              className="w-4 h-4 rounded border border-gray-200 inline-block"
              style={{ backgroundColor: "#ffffff" }}
            />
            Unmarked
          </span>

        </div>

        <p className="mt-4 text-sm text-gray-500">
          Click a date to edit its attendance. Milk quantity can be
          customized only for the selected date.
        </p>

      </div>

      {/* Date editor popup */}
      {selectedDate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !saving) {
              setSelectedDate(null);
              setError("");
            }
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="attendance-editor-title"
          >

            {/* Editor header */}
            <div className="flex justify-between items-start gap-3">

              <div>
                <h2
                  id="attendance-editor-title"
                  className="text-xl font-bold text-gray-900"
                >
                  Edit Attendance
                </h2>

                <p className="text-sm text-gray-500 mt-1">
                  {selectedCustomer.name}
                </p>

                <p className="text-sm font-semibold text-gray-700">
                  {selectedDate.toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedDate(null);
                  setError("");
                }}
                disabled={saving}
                className="text-gray-500 hover:text-red-600 text-2xl leading-none"
                aria-label="Close editor"
              >
                ×
              </button>

            </div>

            {/* Present / Absent selection */}
            <div className="mt-6">

              <label className="block text-sm font-semibold text-gray-800 mb-3">
                Select Attendance
              </label>

              <div className="grid grid-cols-2 gap-3">

                <button
                  type="button"
                  onClick={() => setStatus("Present")}
                  style={{
                    backgroundColor:
                      status === "Present" ? "#dcfce7" : "#ffffff",
                    borderColor:
                      status === "Present" ? "#22c55e" : "#e5e7eb",
                    color: "#15803d",
                  }}
                  className="py-3 rounded-xl border-2 font-bold transition"
                >
                  ✓ Present
                </button>

                <button
                  type="button"
                  onClick={() => setStatus("Absent")}
                  style={{
                    backgroundColor:
                      status === "Absent" ? "#fee2e2" : "#ffffff",
                    borderColor:
                      status === "Absent" ? "#ef4444" : "#e5e7eb",
                    color: "#b91c1c",
                  }}
                  className="py-3 rounded-xl border-2 font-bold transition"
                >
                  ✕ Absent
                </button>

              </div>
            </div>

            {/* Milk quantity */}
            {status === "Present" && (
              <div className="mt-5">

                <label className="block text-sm font-semibold text-gray-800 mb-2">
                  Milk Quantity (Litres)
                </label>

                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="Enter milk quantity"
                  className="w-full px-4 py-3 rounded-xl border border-gray-300 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500"
                />

                <p className="text-xs text-gray-500 mt-2">
                  Regular quantity: {selectedCustomer.milk} L.
                  Changing this value will not change the customer's
                  regular quantity or other dates.
                </p>

              </div>
            )}

            {/* Absent information */}
            {status === "Absent" && (
              <div className="mt-5 rounded-lg bg-red-50 border border-red-100 p-3 text-sm text-red-700">
                This customer will be marked absent. Milk quantity
                for this date will be saved as 0 L.
              </div>
            )}

            {/* Error */}
            {error && (
              <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}

            {/* Save and Cancel */}
            <div className="flex gap-3 mt-6">

              <button
                type="button"
                onClick={saveAttendance}
                disabled={saving}
                className="flex-1 py-3 rounded-xl bg-green-600 text-white font-bold hover:bg-green-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedDate(null);
                  setError("");
                }}
                disabled={saving}
                className="flex-1 py-3 rounded-xl border border-gray-300 bg-white text-gray-700 font-semibold hover:bg-gray-50"
              >
                Cancel
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default ReceiverCalendar;
