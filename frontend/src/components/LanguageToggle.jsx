import { useLanguage } from "../context/LanguageContext.jsx";

// variant="nav"  -> compact, transparent button for the dark top bar
// default        -> white button used on the landing page and login card
export default function LanguageToggle({ className = "", style, variant = "default" }) {
  const { language, setLanguage, t } = useLanguage();

  const label = `🌐 ${language === "en" ? "हिंदी" : "English"}`;
  const onClick = () => setLanguage(language === "en" ? "hi" : "en");

  if (variant === "nav") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={t("Change language")}
        className={`df-nav-lang ${className}`}
        style={{
          padding: "8px 12px",
          borderRadius: 12,
          border: "1px solid currentColor",
          background: "transparent",
          color: "inherit",
          font: "inherit",
          fontSize: 14,
          fontWeight: 600,
          cursor: "pointer",
          whiteSpace: "nowrap",
          ...style,
        }}
      >
        {label}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("Change language")}
      className={`language-toggle ${className}`}
      style={style}
    >
      {label}
    </button>
  );
}
