import PasswordRecovery from "./components/PasswordRecovery.jsx";
import { useState, useEffect, useRef } from "react";
import { localDay } from "./components/FinancialReport.jsx";
import { TODAY_MILK_RATE } from "./data/dairy.js";
import { apiRequest, signOut, signIn, savedSession } from "./api/dairyApi.js";

import LandingPage from "./pages/LandingPage.jsx";
import { useLanguage } from "./context/LanguageContext.jsx";
import LanguageToggle from "./components/LanguageToggle.jsx";

import Navbar from "./components/layout/Navbar.jsx";
import Footer from "./components/layout/Footer.jsx";

import Home from "./pages/Home.jsx";
import AdministrationPage from "./pages/AdministrationPage.jsx";
import AdminReceivers from "./pages/AdminReceivers.jsx";
import AdminAttendance from "./pages/AdminAttendance.jsx";
import AdminPayments from "./pages/AdminPayments.jsx";
import AdminReports from "./pages/AdminReports.jsx";
import CustomerProfile from "./pages/CustomerProfile.jsx";
import ReceiverCalendar from "./pages/ReceiverCalendar.jsx";
import ModulePage from "./pages/ModulePage.jsx";
import MenuPage from "./pages/MenuPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import ContactPage from "./pages/ContactPage.jsx";

import FarmManagementPage from "./pages/FarmManagementPage.jsx";

export default function App() {
  const [recoveringPassword, setRecoveringPassword] = useState(false);
  const { t } = useLanguage();

  const [loggedIn, setLoggedIn] = useState(
    !!savedSession()
  );

  const [showLanding, setShowLanding] = useState(
    !savedSession() && window.location.hash !== "#/login"
  );

  const [dark, setDark] = useState(
    localStorage.getItem("dairyflow_theme") === "dark"
  );

  const [page, setPage] = useState("Home");
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [module, setModule] = useState("");
  const [search, setSearch] = useState("");

  const [todayMilkRate, setTodayMilkRate] = useState(() => {
    const savedRate = localStorage.getItem("dairyflow_todayMilkRate");

    return savedRate !== null && Number.isFinite(Number(savedRate))
      ? Number(savedRate)
      : TODAY_MILK_RATE;
  });

  const [isEditingMilkRate, setIsEditingMilkRate] = useState(false);

  const [milkRateInput, setMilkRateInput] = useState(() => {
    const savedRate = localStorage.getItem("dairyflow_todayMilkRate");

    return savedRate !== null
      ? savedRate
      : String(TODAY_MILK_RATE);
  });

  // Customer data from backend
  const [customers, setCustomers] = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [customerError, setCustomerError] = useState("");

  // Add customer form
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerMilk, setNewCustomerMilk] = useState("1");

  // Load customers from backend
  useEffect(() => {
    const loadCustomers = async () => {
      try {
        setLoadingCustomers(true);
        setCustomerError("");

        const data = await apiRequest("/api/customers");

        if (!Array.isArray(data)) {
          throw new Error("Invalid customer data received from backend.");
        }

        const normalizedCustomers = data.map((customer) => ({
          ...customer,
          id: Number(customer.id),
          milk: Number(customer.milk),
          rate: Number(customer.rate),
        }));

        setCustomers(normalizedCustomers);
      } catch (error) {
        console.error("Failed to load customers:", error);
        setCustomerError(
          error.message || "Unable to load customers."
        );
      } finally {
        setLoadingCustomers(false);
      }
    };

    if (loggedIn) loadCustomers();
  }, [loggedIn]);

  // Daily and monthly summary
  const [dailySummary, setDailySummary] = useState(null);
  const [dailyError, setDailyError] = useState("");
  const [monthlySales, setMonthlySales] = useState(0);

  useEffect(() => {
    if (!loggedIn) return;

    let active = true;

    setDailySummary(null);
    setDailyError("");
    setMonthlySales(0);

    const day = localDay();
    const [year, month] = day.split("-");

    Promise.all([
      apiRequest(`/api/reports/${year}/${Number(month)}`),
      apiRequest(`/api/rates/${day}`),
    ])
      .then(([report, rate]) => {
        if (!active) return;

        const deliveries = Array.isArray(report.deliveries)
          ? report.deliveries
          : [];

        const entries = deliveries.filter(
          (row) => row.day === day
        );

        // Monthly milk sales from all Present delivery records
        const monthPrefix = day.slice(0, 7);

        const monthlyEntries = deliveries.filter(
          (row) =>
            typeof row.day === "string" &&
            row.day.startsWith(monthPrefix) &&
            row.status === "Present"
        );

        const calculatedMonthlySales = monthlyEntries.reduce(
          (sum, row) => sum + Number(row.amount || 0),
          0
        );

        setMonthlySales(calculatedMonthlySales);

        setDailySummary({
          milk: entries
            .filter((r) => r.status === "Present")
            .reduce((sum, r) => sum + Number(r.milk), 0),

          amount:
            entries.reduce(
              (sum, r) => sum + Math.round(Number(r.amount) * 100),
              0
            ) / 100,

          present: entries.filter(
            (r) => r.status === "Present"
          ).length,

          absent: entries.filter(
            (r) => r.status === "Absent"
          ).length,
        });

        setTodayMilkRate(Number(rate.rate));
        setMilkRateInput(String(rate.rate));
      })
      .catch((e) => {
        if (active) setDailyError(e.message);
      });

    return () => {
      active = false;
    };
  }, [page, loggedIn, customers]);

  // Calendar
  const [calendarMonth, setCalendarMonth] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );

  const [calendarAttendance, setCalendarAttendance] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("dairyflow_calendarAttendance") || "{}"
      );
    } catch {
      return {};
    }
  });

  // Save milk rate
  useEffect(() => {
    localStorage.setItem(
      "dairyflow_todayMilkRate",
      String(todayMilkRate)
    );
  }, [todayMilkRate]);

  const saveTodayMilkRate = async (event) => {
    event.preventDefault();

    const nextRate = Number(milkRateInput);

    if (
      !Number.isFinite(nextRate) ||
      nextRate < 0 ||
      milkRateInput.trim() === ""
    ) {
      alert(t("Please enter a valid non-negative milk price."));
      return;
    }

    try {
      await apiRequest(`/api/rates/${localDay()}`, {
        method: "PUT",
        body: JSON.stringify({ rate: nextRate }),
      });
    } catch (error) {
      alert(error.message);
      return;
    }

    setTodayMilkRate(nextRate);
    setMilkRateInput(String(nextRate));
    setIsEditingMilkRate(false);
  };

  // Add customer
  const addCustomer = async (event) => {
    event.preventDefault();

    const name = newCustomerName.trim();
    const phone = newCustomerPhone.trim();
    const milk = Number(newCustomerMilk);
    const rate = todayMilkRate;

    if (!name || !phone) {
      alert(t("Please enter the customer name and phone number."));
      return;
    }

    if (!/^\d{10}$/.test(phone)) {
      alert(t("Please enter a valid 10-digit phone number."));
      return;
    }

    if (
      customers.some(
        (customer) => String(customer.phone) === phone
      )
    ) {
      alert(t("A customer with this phone number already exists."));
      return;
    }

    if (!Number.isFinite(milk) || milk <= 0) {
      alert(t("Please enter a valid milk quantity greater than 0."));
      return;
    }

    try {
      setCustomerError("");

      const savedCustomer = await apiRequest("/api/customers", {
        method: "POST",
        body: JSON.stringify({
          name,
          phone,
          milk,
          rate,
        }),
      });

      const normalizedCustomer = {
        ...savedCustomer,
        id: Number(savedCustomer.id),
        milk: Number(savedCustomer.milk),
        rate: Number(savedCustomer.rate),
      };

      setCustomers((currentCustomers) => [
        ...currentCustomers,
        normalizedCustomer,
      ]);

      setNewCustomerName("");
      setNewCustomerPhone("");
      setNewCustomerMilk("1");

      alert(t("Customer added successfully!"));
    } catch (error) {
      console.error("Failed to add customer:", error);
      alert(error.message || t("Failed to add customer. Please try again."));
    }
  };

  // Remove customer
  const [removingCustomer, setRemovingCustomer] = useState(null);

  const removeCustomer = async (customerId) => {
    if (removingCustomer !== null) return;

    const customer = customers.find(
      (item) => item.id === customerId
    );

    if (!customer) return;

    if (
      !window.confirm(
        t("Remove {name} from Milk Receivers?").replace(
          "{name}",
          customer.name
        )
      )
    ) {
      return;
    }

    setRemovingCustomer(customerId);

    try {
      await apiRequest(`/api/customers/${customerId}`, {
        method: "DELETE",
      });
    } catch (error) {
      alert(error.message || t("Unable to remove this buyer. Please try again."));
      return;
    } finally {
      setRemovingCustomer(null);
    }

    setCustomers((currentCustomers) =>
      currentCustomers.filter(
        (item) => item.id !== customerId
      )
    );

    setCalendarAttendance((current) => {
      const next = { ...current };
      delete next[customerId];
      return next;
    });

    if (selectedCustomer?.id === customerId) {
      setSelectedCustomer(null);
      setPage("Home");
      setModule("");
    }
  };

  // Attendance records for a customer
  const getAttendanceRecords = (customerId) => {
    const customerAttendance =
      calendarAttendance[customerId] || {};

    return Object.values(customerAttendance);
  };

  // Save calendar attendance to localStorage
  useEffect(() => {
    localStorage.setItem(
      "dairyflow_calendarAttendance",
      JSON.stringify(calendarAttendance)
    );
  }, [calendarAttendance]);

  // Open customer calendar
  const openCalendar = (customer) => {
    setSelectedCustomer(customer);

    setCalendarMonth(
      new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    );

    setPage("ReceiverCalendar");
    setModule("");
  };

  // Format date
  const dateKey = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");

    return `${y}-${m}-${d}`;
  };

  // Toggle local calendar attendance
  const togglePresent = (customerId, date) => {
    const key = dateKey(date);

    setCalendarAttendance((old) => {
      const next = { ...old };
      const currentStatus = next[customerId]?.[key];

      next[customerId] = {
        ...(next[customerId] || {}),
      };

      // Unmarked -> Present -> Absent -> Unmarked
      if (!currentStatus) {
        next[customerId][key] = "Present";
      } else if (currentStatus === "Present") {
        next[customerId][key] = "Absent";
      } else {
        delete next[customerId][key];
      }

      if (Object.keys(next[customerId]).length === 0) {
        delete next[customerId];
      }

      return next;
    });
  };

  // Login states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState("");

  // Settings states
  const [managerName, setManagerName] = useState(
    localStorage.getItem("dairyflow_managerName") ||
      "Dairy Manager"
  );

  const [managerEmail, setManagerEmail] = useState(
    localStorage.getItem("dairyflow_managerEmail") || ""
  );

  const [milkNotifications, setMilkNotifications] = useState(true);
  const [attendanceNotifications, setAttendanceNotifications] = useState(true);
  const [paymentNotifications, setPaymentNotifications] = useState(true);

  const [defaultUnit, setDefaultUnit] = useState("Litres (L)");
  const [currency, setCurrency] = useState("INR (₹)");

  const [profileSaved, setProfileSaved] = useState(false);

  // Save theme
  useEffect(() => {
    localStorage.setItem(
      "dairyflow_theme",
      dark ? "dark" : "light"
    );
  }, [dark]);

  // Keep session expiry across refreshes and tabs
  useEffect(() => {
    let timer;
    let wasSignedIn = !!savedSession();

    function syncSession() {
      clearTimeout(timer);

      const session = savedSession();
      setLoggedIn(!!session);

      if (session) {
        setShowLanding(false);
        timer = setTimeout(
          syncSession,
          Math.max(0, session.expires_at - Date.now())
        );
      } else if (wasSignedIn) {
        setShowLanding(true);
      }
      wasSignedIn = !!session;
    }

    syncSession();

    window.addEventListener("dairyflow-session", syncSession);
    window.addEventListener("storage", syncSession);
    window.addEventListener("focus", syncSession);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("dairyflow-session", syncSession);
      window.removeEventListener("storage", syncSession);
      window.removeEventListener("focus", syncSession);
    };
  }, []);

  // Save login
  useEffect(() => {
    localStorage.setItem("dairyflowLoggedIn", loggedIn);
  }, [loggedIn]);

  // Navigation
  const goHome = () => {
    setPage("Home");
    setSelectedCustomer(null);
    setModule("");
  };

  const openCustomer = (customer) => {
    setSelectedCustomer(customer);
    setPage("CustomerProfile");
    setModule("");
  };

  const openModule = (name) => {
    setModule(name);
    setPage("Module");
  };

  // Updated back navigation
  const goBack = () => {
    if (page === "Module") {
      setPage("CustomerProfile");
      setModule("");
    } else if (
      [
        "FarmFeed",
        "FarmMedicine",
        "FarmHealth",
        "FarmStaff",
        "FarmInventory",
      ].includes(page)
    ) {
      setPage("Administration");
    } else {
      goHome();
    }
  };

  // Logout
  const logout = () => {
    signOut().catch((error) =>
      alert(error.message || t("Signed out locally. Server session revocation failed."))
    );

    setLoggedIn(false);
    setShowLanding(true);
    setPage("Home");
    setSelectedCustomer(null);
    setModule("");

    localStorage.removeItem("dairyflowLoggedIn");
    localStorage.removeItem("dairyflow_currentUser");
  };

  const filteredCustomers = customers.filter(
    (customer) =>
      customer.name.toLowerCase().includes(search.toLowerCase()) ||
      String(customer.phone).includes(search)
  );

  const totalMilk = dailySummary?.milk ?? 0;
  const totalAmount = dailySummary?.amount ?? 0;
  const totalPresent = dailySummary?.present ?? 0;
  const totalAbsent = dailySummary?.absent ?? 0;

  const bg = dark
    ? "bg-gray-950 text-gray-100"
    : "bg-green-50 text-gray-900";

  const card = dark
    ? "bg-gray-900 border-gray-700 text-gray-100"
    : "bg-white border-green-100 text-gray-900";

  const muted = dark ? "text-gray-400" : "text-gray-600";

  const button = dark
    ? "bg-gray-800 hover:bg-gray-700 text-white"
    : "bg-green-100 hover:bg-green-200 text-green-800";

  // Browser back-button support
  const navStarted = useRef(false);

  useEffect(() => {
    const snapshot = {
      dfNav: true,
      screen: !loggedIn ? (showLanding ? "landing" : "login") : "app",
      page: loggedIn ? page : "Home",
      customerId: loggedIn ? selectedCustomer?.id ?? null : null,
      module: loggedIn ? module : "",
    };

    if (!navStarted.current) {
      navStarted.current = true;
      window.history.replaceState(snapshot, "");
      return;
    }

    const current = window.history.state;

    const same =
      current &&
      current.screen === snapshot.screen &&
      current.page === snapshot.page &&
      current.customerId === snapshot.customerId &&
      current.module === snapshot.module;

    if (!same) window.history.pushState(snapshot, "");
  }, [loggedIn, showLanding, page, selectedCustomer, module]);

  useEffect(() => {
    const onPopState = (event) => {
      const s = event.state;
      if (!s || !s.dfNav) return;

      if (!loggedIn) {
        setShowLanding(s.screen !== "login");
        return;
      }

      if (s.screen !== "app") {
        window.history.pushState(
          {
            dfNav: true,
            screen: "app",
            page,
            customerId: selectedCustomer?.id ?? null,
            module,
          },
          ""
        );
        return;
      }

      const customer =
        s.customerId == null
          ? null
          : customers.find((c) => c.id === s.customerId) || null;

      if (s.customerId != null && !customer) {
        setPage("Home");
        setSelectedCustomer(null);
        setModule("");
        return;
      }

      setSelectedCustomer(customer);
      setPage(s.page);
      setModule(s.module);
    };

    window.addEventListener("popstate", onPopState);

    return () => window.removeEventListener("popstate", onPopState);
  }, [loggedIn, page, selectedCustomer, module, customers]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page, loggedIn, showLanding]);

  if (!loggedIn && recoveringPassword) return <PasswordRecovery onBack={() => setRecoveringPassword(false)} />;

  // Show Landing Page before Login
  if (!loggedIn && showLanding) {
    return (
      <LandingPage
        onSignIn={() => {
          setShowLanding(false);
          setLoginError("");
        }}
      />
    );
  }

  // Login screen
  if (!loggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-100 via-white to-emerald-200 px-4 py-10">
        <div className="df-login relative w-full max-w-md bg-white rounded-3xl shadow-xl p-8 border border-green-100">
          <LanguageToggle className="absolute top-4 right-4" />

          <div className="text-center mb-8">
            <div className="w-16 h-16 mx-auto bg-green-600 text-white rounded-2xl flex items-center justify-center text-3xl mb-4">
              🥛
            </div>

            <h1 className="text-3xl font-bold text-green-800">
              DairyFlow
            </h1>

            <p className="text-sm text-gray-400 mt-1">
              by Raj Enterprise
            </p>

            <p className="text-gray-500 mt-2">
              {t("Smart dairy management made simple.")}
            </p>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();

              if (signingIn) return;

              setSigningIn(true);
              setLoginError("");

              try {
                await signIn(email.trim(), password);

                setPassword("");
                setLoggedIn(true);
                setShowLanding(false);
                setPage("Home");
              } catch (error) {
                setLoginError(error.message);
              } finally {
                setSigningIn(false);
              }
            }}
          >
            <label className="block font-semibold text-gray-700 mb-2">
              {t("Email")}
            </label>

            <input
              autoComplete="username"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("Enter your email")}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 mb-5 outline-none focus:ring-2 focus:ring-green-400 text-gray-800"
            />

            <label className="block font-semibold text-gray-700 mb-2">
              {t("Password")}
            </label>

            <div className="relative">
              <input
                autoComplete="current-password"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("Enter your password")}
                className="w-full border border-gray-300 rounded-xl px-4 py-3 pr-14 outline-none focus:ring-2 focus:ring-green-400 text-gray-800"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-3 text-gray-500"
              >
                {showPassword ? "🙈" : "👁️"}
              </button>
            </div>

            {loginError && (
              <p role="alert" className="mt-4 text-red-700">
                {loginError}
              </p>
            )}

            <p className="mt-4 text-sm text-gray-500">
              {t("Your session lasts 60 minutes.")}
            </p>

            <button
              disabled={signingIn}
              type="submit"
              className="w-full mt-7 bg-green-600 hover:bg-green-700 text-white py-3 rounded-xl font-semibold transition"
            >
              {signingIn ? t("Signing in…") : t("Sign In")}
            </button>
          </form>
          <button type="button" disabled={signingIn} onClick={() => setRecoveringPassword(true)} className="w-full mt-5 text-green-800 underline">{t("Forgot password?")}</button>

          <p className="text-center text-sm text-gray-400 mt-6">
            © {new Date().getFullYear()} DairyFlow by Raj Enterprise.{" "}
            {t("All rights reserved.")}
          </p>
        </div>
      </div>
    );
  }

  // Main application
  return (
    <div
      className={`df-shell w-full min-w-0 min-h-screen overflow-x-hidden flex flex-col transition-colors duration-300 ${bg}`}
    >
      <Navbar
        dark={dark}
        page={page}
        setPage={setPage}
        goHome={goHome}
        logout={logout}
        button={button}
      />

      <main key={page} className="df-screen w-full min-w-0 flex-1">
        {dailyError && (
          <p role="alert" className="px-4 py-3">
            {t("Unable to load saved daily totals:")} {dailyError}
          </p>
        )}

        {!dailySummary && !dailyError && (
          <p role="status" className="px-4 py-3">
            {t("Loading saved daily totals…")}
          </p>
        )}

        {page === "Home" && (
          <Home
            dark={dark}
            setPage={setPage}
            search={search}
            setSearch={setSearch}
            todayMilkRate={todayMilkRate}
            isEditingMilkRate={isEditingMilkRate}
            setIsEditingMilkRate={setIsEditingMilkRate}
            milkRateInput={milkRateInput}
            setMilkRateInput={setMilkRateInput}
            customers={customers}
            loadingCustomers={loadingCustomers}
            customerError={customerError}
            saveTodayMilkRate={saveTodayMilkRate}
            openCalendar={openCalendar}
            openCustomer={openCustomer}
            filteredCustomers={filteredCustomers}
            totalMilk={totalMilk}
            bg={bg}
            card={card}
            muted={muted}
            button={button}
          />
        )}

        {page === "Administration" && (
          <AdministrationPage
            setPage={setPage}
            customers={customers}
            totalMilk={totalMilk}
            totalAmount={totalAmount}
            totalPresent={totalPresent}
            totalAbsent={totalAbsent}
            monthlySales={monthlySales}
            monthKey={localDay().slice(0, 7)}
            bg={bg}
            card={card}
            muted={muted}
          />
        )}

        {[
          "FarmFeed",
          "FarmMedicine",
          "FarmHealth",
          "FarmStaff",
          "FarmInventory",
        ].includes(page) && (
          <FarmManagementPage
            page={page}
            setPage={setPage}
            dark={dark}
            bg={bg}
            card={card}
            muted={muted}
          />
        )}

        {page === "AdminReceivers" && (
          <AdminReceivers
            dark={dark}
            setPage={setPage}
            todayMilkRate={todayMilkRate}
            customers={customers}
            newCustomerName={newCustomerName}
            setNewCustomerName={setNewCustomerName}
            newCustomerPhone={newCustomerPhone}
            setNewCustomerPhone={setNewCustomerPhone}
            newCustomerMilk={newCustomerMilk}
            setNewCustomerMilk={setNewCustomerMilk}
            addCustomer={addCustomer}
            removeCustomer={removeCustomer}
            bg={bg}
            card={card}
            muted={muted}
          />
        )}

        {page === "AdminAttendance" && (
          <AdminAttendance
            dark={dark}
            setPage={setPage}
            customers={customers}
            bg={bg}
            card={card}
            muted={muted}
          />
        )}

        {page === "AdminPayments" && (
          <AdminPayments
            dark={dark}
            setPage={setPage}
            customers={customers}
            totalAmount={totalAmount}
            bg={bg}
            card={card}
            muted={muted}
          />
        )}

        {page === "AdminReports" && (
          <AdminReports
            calendarAttendance={calendarAttendance}
            getAttendanceRecords={getAttendanceRecords}
            setPage={setPage}
            customers={customers}
            totalMilk={totalMilk}
            totalAmount={totalAmount}
            totalPresent={totalPresent}
            totalAbsent={totalAbsent}
            bg={bg}
            card={card}
            muted={muted}
          />
        )}

        {page === "Menu" && (
          <MenuPage
            setPage={setPage}
            setSelectedCustomer={setSelectedCustomer}
            setModule={setModule}
            customers={customers}
            bg={bg}
            card={card}
            muted={muted}
          />
        )}

        {page === "Settings" && (
          <SettingsPage
            dark={dark}
            setDark={setDark}
            managerName={managerName}
            setManagerName={setManagerName}
            managerEmail={managerEmail}
            setManagerEmail={setManagerEmail}
            milkNotifications={milkNotifications}
            setMilkNotifications={setMilkNotifications}
            attendanceNotifications={attendanceNotifications}
            setAttendanceNotifications={setAttendanceNotifications}
            paymentNotifications={paymentNotifications}
            setPaymentNotifications={setPaymentNotifications}
            defaultUnit={defaultUnit}
            setDefaultUnit={setDefaultUnit}
            currency={currency}
            setCurrency={setCurrency}
            profileSaved={profileSaved}
            setProfileSaved={setProfileSaved}
            goHome={goHome}
            logout={logout}
            bg={bg}
            card={card}
            muted={muted}
          />
        )}

        {page === "Contact" && (
          <ContactPage
            customers={customers}
            goHome={goHome}
            bg={bg}
            card={card}
            muted={muted}
          />
        )}

        {page === "CustomerProfile" && selectedCustomer && (
          <CustomerProfile
            calendarAttendance={calendarAttendance}
            selectedCustomer={selectedCustomer}
            openModule={openModule}
            goBack={goBack}
            bg={bg}
            card={card}
            muted={muted}
          />
        )}

        {page === "ReceiverCalendar" && selectedCustomer && (
          <ReceiverCalendar
            setPage={setPage}
            selectedCustomer={selectedCustomer}
            calendarMonth={calendarMonth}
            setCalendarMonth={setCalendarMonth}
            calendarAttendance={calendarAttendance}
            dateKey={dateKey}
            togglePresent={togglePresent}
            bg={bg}
            card={card}
            muted={muted}
            button={button}
          />
        )}

        {page === "Module" && selectedCustomer && (
          <ModulePage
            calendarAttendance={calendarAttendance}
            dark={dark}
            selectedCustomer={selectedCustomer}
            module={module}
            getAttendanceRecords={getAttendanceRecords}
            goBack={goBack}
            bg={bg}
            card={card}
            muted={muted}
          />
        )}
      </main>

      <Footer />
    </div>
  );
}