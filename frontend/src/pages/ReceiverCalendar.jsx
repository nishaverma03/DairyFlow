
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

  const todayKey = dateKey(today);

  const [records, setRecords] = useState({});
  const [loading, setLoading] = useState(false);

  // Track individual dates being saved
  const [savingDates, setSavingDates] = useState([]);

  // Manual editing
  const [editDate, setEditDate] = useState("");
  const [editQuantity, setEditQuantity] = useState("");
  const [editing, setEditing] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // -----------------------------------------
  // LOAD MONTHLY ATTENDANCE
  // -----------------------------------------

  useEffect(() => {
    let cancelled = false;

    const loadAttendance = async () => {
      setLoading(true);
      setError("");
      setSuccess("");
      setRecords({});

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

  // -----------------------------------------
  // ATTENDANCE SUMMARY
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
  // GENERATE CALENDAR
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
  // AUTOMATIC ATTENDANCE MARKING
  //
  // Unmarked -> Present
  // Present  -> Absent
  // Absent   -> Unmarked
  //
  // Optimistic update: change UI immediately
  // -----------------------------------------

  const toggleAttendance = async (date) => {
    const key = dateKey(date);
    const existing = records[key];

    if (
      date > today ||
      loading ||
      savingDates.includes(key)
    ) {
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

    const previousRecord = existing;

    // UPDATE CALENDAR IMMEDIATELY

    if (nextStatus === "Unmarked") {
      setRecords((previous) => {
        const updated = { ...previous };
        delete updated[key];
        return updated;
      });
    } else {
      setRecords((previous) => ({
        ...previous,
        [key]: {
          status: nextStatus,
          milk:
            nextStatus === "Present"
              ? Number(selectedCustomer.milk ?? 1)
              : 0,
          rate:
            existing?.rate ?? selectedCustomer.rate,
        },
      }));
    }

    // Mark only this date as saving

    setSavingDates((previous) => [
      ...previous,
      key,
    ]);

    setError("");
    setSuccess("");

    try {
      if (nextStatus === "Unmarked") {
        // DELETE ATTENDANCE

        await apiRequest(
          `/api/customers/${selectedCustomer.id}/attendance/${key}`,
          {
            method: "DELETE",
          }
        );
      } else {
        // SAVE PRESENT OR ABSENT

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

        // Sync with backend response

        setRecords((previous) => ({
          ...previous,
          [key]: {
            status: result.status || nextStatus,
            milk: Number(
              result.milk ??
              (nextStatus === "Present" ? milk : 0)
            ),
            rate:
              result.rate ?? selectedCustomer.rate,
          },
        }));
      }
    } catch (err) {
      // RESTORE PREVIOUS STATE IF API FAILS

      setRecords((previous) => {
        const updated = { ...previous };

        if (previousRecord) {
          updated[key] = previousRecord;
        } else {
          delete updated[key];
        }

        return updated;
      });

      setError(
        err.message ||
        "Unable to update attendance. Please try again."
      );
    } finally {
      setSavingDates((previous) =>
        previous.filter((item) => item !== key)
      );
    }
  };

  // -----------------------------------------
  // SELECT DATE FOR MANUAL EDITING
  // -----------------------------------------

  const selectEditDate = (value) => {
    setEditDate(value);
    setError("");
    setSuccess("");

    if (!value) {
      setEditQuantity("");
      return;
    }

    const existing = records[value];

    setEditQuantity(
      String(
        existing?.status === "Present" &&
        existing.milk > 0
          ? existing.milk
          : selectedCustomer.milk ?? 1
      )
    );
  };

  // -----------------------------------------
  // MANUAL MILK QUANTITY EDITING
  // -----------------------------------------

  const saveManualEdit = async () => {
    if (!editDate) {
      setError("Please select a date.");
      return;
    }

    const quantity = Number(editQuantity);

    if (
      !editQuantity ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      setError(
        "Please enter a valid milk quantity greater than zero."
      );
      return;
    }

    const date = new Date(`${editDate}T00:00:00`);

    if (date > today) {
      setError("Future dates cannot be edited.");
      return;
    }

    if (savingDates.includes(editDate)) {
      setError("Please wait for attendance saving to finish.");
      return;
    }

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

      setRecords((previous) => ({
        ...previous,
        [editDate]: {
          status: result.status || "Present",
          milk: Number(result.milk ?? quantity),
          rate:
            result.rate ?? selectedCustomer.rate,
        },
      }));

      setEditQuantity(
        String(result.milk ?? quantity)
      );

      setSuccess(
        `Milk quantity updated to ${quantity} L successfully!`
      );
    } catch (err) {
      setError(
        err.message ||
        "Unable to update milk quantity."
      );
    } finally {
      setEditing(false);
    }
  };

  // -----------------------------------------
  // RENDER
  // -----------------------------------------

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-4 py-5 sm:py-8 bg-white text-gray-900 min-h-screen">

      {/* BACK BUTTON */}

      <button
        onClick={() => setPage("Home")}
        className="text-green-600 font-semibold mb-6 hover:text-green-700"
      >
        ← Back to Milk Receivers
      </button>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 md:p-8 shadow-sm">

        {/* HEADER */}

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

          {/* MONTH NAVIGATION */}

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
                  new Date(year, Number(e.target.value), 1)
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

        {/* SUMMARY */}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-6">

          <div className="rounded-xl border border-gray-200 p-4">
            <p className="text-gray-600">Present</p>
            <h3 className="text-2xl font-bold text-green-600">
              {presentCount}
            </h3>
          </div>

          <div className="rounded-xl border border-gray-200 p-4">
            <p className="text-gray-600">Absent</p>
            <h3 className="text-2xl font-bold text-red-600">
              {absentCount}
            </h3>
          </div>

          <div className="rounded-xl border border-gray-200 p-4">
            <p className="text-gray-600">
              Not marked / Future
            </p>
            <h3 className="text-2xl font-bold text-gray-700">
              {unmarkedCount}
            </h3>
          </div>

        </div>

        {/* LOADING */}

        {loading && (
          <p className="text-center text-gray-500 my-4">
            Loading attendance...
          </p>
        )}

        {/* ERROR */}

        {error && (
          <p className="text-red-600 bg-red-50 rounded-lg p-3 mb-4">
            {error}
          </p>
        )}

        {/* SUCCESS */}

        {success && (
          <p className="text-green-700 bg-green-50 rounded-lg p-3 mb-4">
            ✓ {success}
          </p>
        )}

        {/* ATTENDANCE CALENDAR */}

        <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-2 sm:p-4 shadow-sm">

          {/* WEEKDAYS */}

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

          {/* DATES */}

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

              const isPresent =
                record?.status === "Present";

              const isAbsent =
                record?.status === "Absent";

              const isFuture = date > today;

              const isToday = key === todayKey;

              const isSaving =
                savingDates.includes(key);

              return (
                <button
                  key={key}
                  type="button"
                  disabled={
                    isFuture ||
                    loading ||
                    isSaving
                  }
                  onClick={() => toggleAttendance(date)}
                  title={
                    isFuture
                      ? "Future date"
                      : isPresent
                      ? "Click to mark Absent"
                      : isAbsent
                      ? "Click to clear attendance"
                      : "Click to mark Present"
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
                      Saving...
                    </span>
                  ) : isPresent ? (
                    <>
                      <span className="w-6 h-6 rounded-full bg-green-200 text-green-800 border border-green-400 flex items-center justify-center text-xs font-bold">
                        P
                      </span>

                      <span className="text-[10px] font-semibold text-green-800">
                        {record.milk} L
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

        {/* MANUAL MILK QUANTITY EDITOR */}

        <section
          id="attendance-editor"
          className="mt-6 rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 shadow-sm"
        >

          <div className="mb-5">
            <h2 className="text-xl font-bold text-gray-900">
              Edit Milk Quantity
            </h2>

            <p className="text-sm text-gray-500 mt-1">
              Manually change the milk quantity for any date.
              Changes will affect only the selected date.
            </p>
          </div>

          <div className="space-y-5">

            {/* DATE SELECTION */}

            <div>
              <label className="block text-sm font-semibold mb-2 text-gray-800">
                Select Date
              </label>

              <input
                type="date"
                value={editDate}
                max={todayKey}
                onChange={(e) =>
                  selectEditDate(e.target.value)
                }
                className="w-full px-4 py-3 rounded-xl border border-gray-300 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>

            {editDate && (
              <>

                {/* SELECTED INFORMATION */}

                <div className="rounded-xl bg-green-50 border border-green-100 p-4">

                  <p className="text-xs font-medium text-gray-500 uppercase">
                    Selected Customer
                  </p>

                  <p className="font-bold text-gray-900 mt-1">
                    {selectedCustomer.name}
                  </p>

                  <p className="text-xs font-medium text-gray-500 uppercase mt-3">
                    Selected Date
                  </p>

                  <p className="font-bold text-green-700 mt-1">
                    {new Date(
                      `${editDate}T00:00:00`
                    ).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </p>

                  <p className="text-xs text-gray-500 mt-2">
                    Current attendance:{" "}
                    {records[editDate]?.status || "Unmarked"}
                  </p>

                </div>

                {/* MILK QUANTITY */}

                <div>
                  <label className="block text-sm font-semibold mb-2 text-gray-800">
                    Milk Quantity (Litres)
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
                    placeholder="Enter milk quantity"
                    className="w-full px-4 py-3 rounded-xl border border-gray-300 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500"
                  />

                  <p className="text-xs text-gray-500 mt-2">
                    Regular quantity: {selectedCustomer.milk} L.
                    Changing this quantity will not change the
                    customer's regular milk quantity.
                  </p>
                </div>

                {/* SAVE */}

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
                  {editing
                    ? "Updating..."
                    : "Save Milk Quantity"}
                </button>

              </>
            )}

            {!editDate && (
              <div className="rounded-xl bg-gray-50 border border-dashed border-gray-300 p-6 text-center">

                <div className="text-3xl mb-3">
                  🥛
                </div>

                <p className="text-gray-700 font-semibold">
                  No date selected
                </p>

                <p className="text-sm text-gray-500 mt-1">
                  Select a date above to manually edit its milk quantity.
                </p>

              </div>
            )}

          </div>
        </section>

        {/* LEGEND */}

        <div className="flex flex-wrap gap-4 mt-6 text-sm text-gray-600">

          <span className="flex items-center gap-2">
            <span className="w-4 h-4 rounded bg-green-100 border border-green-400 inline-block" />
            Present
          </span>

          <span className="flex items-center gap-2">
            <span className="w-4 h-4 rounded bg-red-100 border border-red-400 inline-block" />
            Absent
          </span>

          <span className="flex items-center gap-2">
            <span className="w-4 h-4 rounded border border-gray-200 bg-white inline-block" />
            Unmarked
          </span>

        </div>

        <p className="mt-4 text-sm text-gray-500">
          Click a date to automatically cycle between Present,
          Absent and Unmarked. Use Edit Milk Quantity below to
          manually change the quantity for a particular date.
        </p>

      </div>
    </div>
  );
};

export default ReceiverCalendar;
