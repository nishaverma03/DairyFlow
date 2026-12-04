
import {
  House,
  LayoutGrid,
  LogOut,
  Milk,
  Phone,
  Settings,
} from "lucide-react";

import LanguageToggle from "../LanguageToggle.jsx";

const destinations = [
  { page: "Home", label: "Home", Icon: House },
  { page: "Administration", label: "Admin", Icon: LayoutGrid },
  { page: "Contact", label: "Contact", Icon: Phone },
  { page: "Settings", label: "Settings", Icon: Settings },
];

const brandButton = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  background: "none",
  border: "none",
  padding: 0,
  cursor: "pointer",
  color: "inherit",
  textAlign: "left",
};

const brandIcon = {
  display: "grid",
  placeItems: "center",
  width: 44,
  height: 44,
  borderRadius: 12,
  background: "#0f7b4f",
  color: "#fff",
  flexShrink: 0,
};

const brandName = {
  display: "block",
  fontSize: 22,
  fontWeight: 700,
  lineHeight: 1.1,
};

const brandBy = {
  display: "block",
  marginTop: 2,
  fontSize: 11,
  fontWeight: 500,
  lineHeight: 1.1,
  opacity: 0.7,
};

export default function Navbar({
  dark,
  page,
  setPage,
  goHome,
  logout,
}) {
  const active = page.startsWith("Admin")
    ? "Administration"
    : ["CustomerProfile", "ReceiverCalendar", "Module", "Menu"].includes(page)
      ? "Home"
      : page;

  return (
    <header className="df-header" data-dark={dark}>
      <div className="df-header-inner">

        {/* Brand */}
        <button
          type="button"
          className="df-brand-new"
          style={brandButton}
          onClick={goHome}
          aria-label="DairyFlow home"
        >
          <span style={brandIcon}>
            <Milk size={23} aria-hidden="true" />
          </span>

          <span>
            <span style={brandName}>DairyFlow</span>
            <span style={brandBy}>by Raj Enterprise</span>
          </span>
        </button>

        {/* Navigation */}
        <nav className="df-nav" aria-label="Main navigation">
          {destinations.map(({ page: target, label, Icon }) => (
            <button
              key={target}
              aria-current={
                active === target ? "location" : undefined
              }
              onClick={
                target === "Home"
                  ? goHome
                  : () => setPage(target)
              }
            >
              <Icon size={20} aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>

        {/* Language + Logout */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexShrink: 0,
          }}
        >
          <LanguageToggle variant="nav" />

          <button
            className="df-signout"
            onClick={logout}
          >
            <LogOut size={18} aria-hidden="true" />
            Sign out
          </button>
        </div>

      </div>
    </header>
  );
}
