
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
  const [loading, setLoading] = useState(false);
  const [savingDate, setSavingDate] = useState(null);
  const [error, setError] = useState("");

  // Load attendance from backend.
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
          setError(
            err.message || "Unable to load attendance."
          );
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

  // Attendance summary.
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

  // Calendar cells.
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

  // CLICK DATE:
  // Unmarked -> Present (Green)
  // Present -> Absent (Red)
  // Absent -> Present (Green)
  const toggleAttendance = async (date) => {
    const key = dateKey(date);

    if (loading || savingDate) return;

    const existing = records[key];

    const nextStatus =
      existing?.status === "Present"
        ? "Absent"
        : "Present";

    const milkQuantity =
      Number(selectedCustomer.milk ?? 1);

    setSavingDate(key);
    setError("");

    try {
      const result = await apiRequest(
        `/api/customers/${selectedCustomer.id}/attendance/${key}`,
        {
          method: "PUT",
          body: JSON.stringify({
            status: nextStatus,
            milk:
              nextStatus === "Present"
                ? milkQuantity
                : null,
          }),
        }
      );

      setRecords((previous) => ({
        ...previous,
        [key]: {
          status: result?.status || nextStatus,
          milk:
            result?.milk ??
            (nextStatus === "Present"
              ? milkQuantity
              : 0),
          rate: result?.rate ?? selectedCustomer.rate,
        },
      }));
    } catch (err) {
      setError(
        err.message || "Unable to save attendance."
      );
    } finally {
      setSavingDate(null);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-4 py-5 sm:py-8 bg-white text-gray-900 min-h-screen">

      {/* Back button */}
      <button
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
              onClick={() =>
                setCalendarMonth(
                  new Date(year, month - 1, 1)
                )
              }
              className="px-3 py-2 rounded-lg text-sm border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            >
              ← Previous
            </button>

            <select
              value={month}
              onChange={(e) =>
                setCalendarMonth(
                  new Date(
                    year,
                    Number(e.target.value),
                    1
                  )
                )
              }
              className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-gray-900 text-sm"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i}>
                  {new Date(2000, i, 1).toLocaleString(
                    "en-IN",
                    { month: "long" }
                  )}
                </option>
              ))}
            </select>

            <select
              value={year}
              onChange={(e) =>
                setCalendarMonth(
                  new Date(
                    Number(e.target.value),
                    month,
                    1
                  )
                )
              }
              className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-gray-900 text-sm"
            >
              {Array.from(
                { length: 101 },
                (_, i) => 2000 + i
              ).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <button
              onClick={() =>
                setCalendarMonth(
                  new Date(year, month + 1, 1)
                )
              }
              className="px-3 py-2 rounded-lg text-sm border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            >
              Next →
            </button>

          </div>
        </div>

        {/* Attendance summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-6">

          <div className="rounded-xl border border-green-200 bg-green-50 p-4">
            <p className="text-green-800">Present</p>
            <h3 className="text-2xl font-bold text-green-700">
              {presentCount}
            </h3>
          </div>

          <div className="rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="text-red-800">Absent</p>
            <h3 className="text-2xl font-bold text-red-700">
              {absentCount}
            </h3>
          </div>

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
            <p className="text-gray-600">
              Not marked / Future
            </p>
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
        {error && (
          <p className="text-red-600 bg-red-50 rounded-lg p-3 mb-4">
            {error}
          </p>
        )}

        {/* Calendar */}
        <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-2 sm:p-4 shadow-sm">

          {/* Weekdays */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2">
            {[
              "Sun",
              "Mon",
              "Tue",
              "Wed",
              "Thu",
              "Fri",
              "Sat",
            ].map((day) => (
              <div
                key={day}
                className="py-2 text-center text-[10px] sm:text-xs font-bold uppercase text-gray-500"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Calendar dates */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2">

            {cells.map((day, index) => {
              if (!day) {
                return (
                  <div
                    key={`blank-${index}`}
                    className="min-h-[65px] sm:min-h-[95px] rounded-lg bg-white"
                  />
                );
              }

              const date = new Date(year, month, day);
              const key = dateKey(date);

              const record = records[key];

              const isPresent =
                record?.status === "Present";

              const isAbsent =
                record?.status === "Absent";

              const isFuture = date > today;

              const isToday =
                date.getFullYear() === today.getFullYear() &&
                date.getMonth() === today.getMonth() &&
                date.getDate() === today.getDate();

              // Calendar background colors.
              let dateStyle =
                "bg-white text-gray-900 border-gray-200";

              if (isPresent) {
                dateStyle =
                  "bg-green-500 text-white border-green-600";
              } else if (isAbsent) {
                dateStyle =
                  "bg-red-500 text-white border-red-600";
              }

              if (isToday) {
                dateStyle +=
                  " ring-2 ring-inset ring-blue-500";
              }

              return (
                <button
                  key={key}
                  type="button"
                  disabled={isFuture || loading || savingDate !== null}
                  onClick={() => toggleAttendance(date)}
                  title={
                    isFuture
                      ? "Future date"
                      : isPresent
                      ? "Present - Click to mark Absent"
                      : isAbsent
                      ? "Absent - Click to mark Present"
                      : "Unmarked - Click to mark Present"
                  }
                  className={`min-w-0 min-h-[65px] sm:min-h-[95px] rounded-lg sm:rounded-xl border p-1.5 sm:p-2 flex flex-col items-center justify-center gap-1 transition-all ${dateStyle} ${
                    isFuture
                      ? "cursor-not-allowed opacity-60"
                      : "cursor-pointer hover:shadow-md hover:scale-[1.02]"
                  }`}
                >

                  {/* Date number */}
                  <span className="text-xs sm:text-sm font-bold">
                    {day}
                  </span>

                  {/* Saving indicator */}
                  {savingDate === key && (
                    <span className="text-[10px] font-semibold">
                      Saving...
                    </span>
                  )}

                  {/* Present */}
                  {isPresent && savingDate !== key && (
                    <>
                      <span className="w-6 h-6 rounded-full bg-green-700 text-white flex items-center justify-center text-xs font-bold">
                        P
                      </span>

                      <span className="text-[10px] font-bold">
                        {record.milk} L
                      </span>
                    </>
                  )}

                  {/* Absent */}
                  {isAbsent && savingDate !== key && (
                    <span className="w-6 h-6 rounded-full bg-red-700 text-white flex items-center justify-center text-xs font-bold">
                      A
                    </span>
                  )}

                  {/* Unmarked */}
                  {!isPresent && !isAbsent && savingDate !== key && (
                    <span className="text-[10px] text-gray-400">
                      Unmarked
                    </span>
                  )}

                </button>
              );
            })}

          </div>
        </section>

        {/* Legend */}
        <div className="flex flex-wrap gap-4 mt-6 text-sm text-gray-600">

          <span className="flex items-center gap-2">
            <span className="w-4 h-4 rounded bg-white border border-gray-300 inline-block" />
            Unmarked
          </span>

          <span className="flex items-center gap-2">
            <span className="w-4 h-4 rounded bg-green-500 inline-block" />
            Present
          </span>

          <span className="flex items-center gap-2">
            <span className="w-4 h-4 rounded bg-red-500 inline-block" />
            Absent
          </span>

        </div>

        <p className="mt-4 text-sm text-gray-500">
          Click any date to mark attendance. First click marks
          Present, second click marks Absent. Clicking again
          changes it back to Present. All changes are saved
          automatically.
        </p>

      </div>
    </div>
  );
};

export default ReceiverCalendar;
