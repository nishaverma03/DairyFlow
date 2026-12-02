import "./LandingPage.css";
import { useLanguage } from "../context/LanguageContext.jsx";
import LanguageToggle from "../components/LanguageToggle.jsx";

// Keep the English text here. It is translated with t() when rendered.
const features = [
  {
    icon: "📅",
    title: "Daily Attendance",
    description:
      "Keep a clear record of daily milk deliveries. Easily mark whether a customer received milk or not.",
    number: "01",
  },
  {
    icon: "🥛",
    title: "Milk Quantity Tracking",
    description:
      "Record the exact quantity of milk delivered. Update litres whenever a customer's daily requirement changes.",
    number: "02",
  },
  {
    icon: "👥",
    title: "Customer Records",
    description:
      "Keep customer information and their delivery history organized in one convenient place.",
    number: "03",
  },
  {
    icon: "💰",
    title: "Payment Management",
    description:
      "Maintain payment records and keep track of customer bills without depending on handwritten calculations.",
    number: "04",
  },
  {
    icon: "📊",
    title: "Reports & Summary",
    description:
      "View organized records and understand milk deliveries, quantities and payments through reports.",
    number: "05",
  },
  {
    icon: "📄",
    title: "Downloadable Records",
    description:
      "Generate individual customer records and keep useful reports available whenever needed.",
    number: "06",
  },
];

export default function LandingPage({ onSignIn }) {
  const { t } = useLanguage();

  return (
    <div className="landing-page">
      {/* NAVBAR */}
      <nav className="landing-navbar">
        <a href="#home" className="landing-brand">
          <div className="brand-icon">🥛</div>
          <div className="brand-name">
            <h2>DairyFlow</h2>
            <span>by Raj Enterprises</span>
          </div>
        </a>

        <div className="nav-links">
          <a href="#about">{t("About")}</a>
          <a href="#features">{t("What We Offer")}</a>
          <a href="#how-it-works">{t("How It Works")}</a>
        </div>

        <div className="nav-actions">
          <LanguageToggle />
          <button className="signin-button" onClick={onSignIn}>
            {t("Sign In")} <span>→</span>
          </button>
        </div>
      </nav>

      {/* HERO */}
      <section className="landing-hero" id="home">
        <div className="hero-background-circle circle-one"></div>
        <div className="hero-background-circle circle-two"></div>

        <div className="hero-content">
          <div className="hero-tag">
            <span></span>
            {t("A SMARTER WAY TO MANAGE YOUR DAIRY")}
          </div>

          <h1>
            {t("Dairy Management,")}
            <br />
            {t("Made")} <span>{t("Simple.")}</span>
          </h1>

          <p>
            {t(
              "Welcome to DairyFlow — a simple and organized way to manage your daily milk delivery business. Move beyond handwritten registers and keep your customer records, milk quantities, attendance and payments together in one place."
            )}
          </p>

          <div className="hero-buttons">
            <button className="hero-button" onClick={onSignIn}>
              {t("Get Started")} <span>→</span>
            </button>
            <a href="#about" className="learn-button">
              {t("Discover DairyFlow")} <span>↓</span>
            </a>
          </div>

          <div className="hero-trust">
            <span>✓</span> {t("Organized records")}
            <span>✓</span> {t("Easy tracking")}
            <span>✓</span> {t("Simple management")}
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-visual-bg"></div>

          <div className="hero-main-card">
            <div className="hero-card-top">
              <div>
                <small>{t("DAILY DAIRY MANAGEMENT")}</small>
                <h3>{t("Your Dairy at a Glance")}</h3>
              </div>
              <span className="hero-card-icon">🥛</span>
            </div>

            <div className="hero-milk-illustration">
              <div className="milk-circle">🥛</div>
              <span>{t("Fresh milk, organized records.")}</span>
            </div>

            <div className="hero-card-bottom">
              <div>
                <span className="mini-icon green">✓</span>
                <div>
                  <strong>{t("Attendance")}</strong>
                  <small>{t("Daily delivery records")}</small>
                </div>
              </div>

              <div>
                <span className="mini-icon yellow">₹</span>
                <div>
                  <strong>{t("Payments")}</strong>
                  <small>{t("Organized billing")}</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT */}
      <section className="about-section" id="about">
        <div className="section-heading">
          <span className="section-tag">{t("GET TO KNOW US")}</span>
          <h2>
            {t("What is")} <span>{t("DairyFlow?")}</span>
          </h2>
          <p>
            {t(
              "A simple digital solution for everyday dairy business management."
            )}
          </p>
        </div>

        <div className="about-content">
          <div className="about-image">
            <div className="about-image-circle">
              <span>🐄</span>
              <div className="about-image-label">
                <strong>{t("From Daily Deliveries")}</strong>
                <small>{t("To Organized Records")}</small>
              </div>
            </div>

            <div className="about-small-card">
              <span>🌿</span>
              <div>
                <strong>{t("Simple by Design")}</strong>
                <small>{t("Made for everyday use")}</small>
              </div>
            </div>
          </div>

          <div className="about-text">
            <h3>{t("Less paperwork. More organized work.")}</h3>
            <p>
              {t(
                "Managing a dairy business involves keeping track of several things every single day — which customers received milk, how much milk was delivered, who has made a payment and what is still pending."
              )}
            </p>
            <p>
              {t(
                "Traditionally, these details are maintained in notebooks and registers. Finding old records, calculating monthly quantities and checking payments can take valuable time."
              )}
            </p>
            <p>
              <strong>{t("DairyFlow makes this process easier.")}</strong>{" "}
              {t(
                "It brings important dairy records together in one organized digital platform, helping reduce manual paperwork and making everyday management simpler."
              )}
            </p>

            <div className="about-points">
              <div>
                <span>✓</span> {t("Replace scattered handwritten records")}
              </div>
              <div>
                <span>✓</span>{" "}
                {t("Keep daily milk delivery information together")}
              </div>
              <div>
                <span>✓</span> {t("Find customer records more conveniently")}
              </div>
              <div>
                <span>✓</span> {t("Make everyday dairy management easier")}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="features-section" id="features">
        <div className="section-heading">
          <span className="section-tag">{t("EVERYTHING IN ONE PLACE")}</span>
          <h2>
            {t("What can you")} <span>{t("do with DairyFlow?")}</span>
          </h2>
          <p>
            {t(
              "All the essential records your daily dairy business needs, organized in one place."
            )}
          </p>
        </div>

        <div className="features-grid">
          {features.map((feature) => (
            <div className="feature-card" key={feature.number}>
              <div className="feature-card-top">
                <span className="feature-icon">{feature.icon}</span>
                <span className="feature-number">{feature.number}</span>
              </div>
              <h3>{t(feature.title)}</h3>
              <p>{t(feature.description)}</p>
              <div className="feature-line"></div>
            </div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="how-section" id="how-it-works">
        <div className="section-heading">
          <span className="section-tag">{t("A SIMPLE PROCESS")}</span>
          <h2>
            {t("How DairyFlow")} <span>{t("Works")}</span>
          </h2>
          <p>
            {t(
              "Keep your everyday dairy records organized in a few simple steps."
            )}
          </p>
        </div>

        <div className="steps-container">
          <div className="step-card">
            <div className="step-number">01</div>
            <div className="step-icon">👥</div>
            <h3>{t("Manage Customers")}</h3>
            <p>
              {t(
                "Keep customer details organized and easily access individual customer records."
              )}
            </p>
          </div>

          <div className="step-connector">→</div>

          <div className="step-card">
            <div className="step-number">02</div>
            <div className="step-icon">🥛</div>
            <h3>{t("Record Daily Deliveries")}</h3>
            <p>
              {t(
                "Update attendance and milk quantities according to each day's delivery."
              )}
            </p>
          </div>

          <div className="step-connector">→</div>

          <div className="step-card">
            <div className="step-number">03</div>
            <div className="step-icon">📊</div>
            <h3>{t("View Your Records")}</h3>
            <p>
              {t(
                "Check payment information and access organized reports whenever required."
              )}
            </p>
          </div>
        </div>
      </section>

      {/* BENEFITS */}
      <section className="benefits-section">
        <div className="benefits-content">
          <div>
            <span className="section-tag">{t("WHY DAIRYFLOW?")}</span>
            <h2>{t("Bring simplicity to your everyday dairy work.")}</h2>
            <p>
              {t(
                "Your time is valuable. Your records matter. DairyFlow helps bring both together with a clean, convenient and organized way to manage daily operations."
              )}
            </p>
          </div>

          <div className="benefit-list">
            <div>
              <span>✓</span>
              <div>
                <strong>{t("Everything together")}</strong>
                <small>{t("Important dairy records in one place.")}</small>
              </div>
            </div>

            <div>
              <span>✓</span>
              <div>
                <strong>{t("Easy to understand")}</strong>
                <small>{t("A simple interface for everyday tasks.")}</small>
              </div>
            </div>

            <div>
              <span>✓</span>
              <div>
                <strong>{t("Better record keeping")}</strong>
                <small>{t("Keep track of deliveries and payments.")}</small>
              </div>
            </div>

            <div>
              <span>✓</span>
              <div>
                <strong>{t("Convenient access")}</strong>
                <small>{t("Find the information you need more easily.")}</small>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="cta-section">
        <div className="cta-decoration cta-decoration-one"></div>
        <div className="cta-decoration cta-decoration-two"></div>

        <span className="cta-icon">🥛</span>
        <span className="cta-tag">{t("WELCOME TO DAIRYFLOW")}</span>

        <h2>
          {t("Make dairy management")}
          <br />
          {t("a little more effortless.")}
        </h2>

        <p>
          {t(
            "Start managing your daily dairy records in a simpler, smarter and more organized way."
          )}
        </p>

        <button className="cta-button" onClick={onSignIn}>
          {t("Sign In to DairyFlow")} <span>→</span>
        </button>
      </section>

      {/* FOOTER */}
      <footer className="landing-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <div className="landing-brand">
              <div className="brand-icon">🥛</div>
              <div className="brand-name">
                <h2>DairyFlow</h2>
                <span>by Raj Enterprises</span>
              </div>
            </div>

            <p>
              {t(
                "Making everyday dairy business management simpler, clearer and more organized."
              )}
            </p>
          </div>

          <div className="footer-links">
            <h4>{t("Explore")}</h4>
            <a href="#home">{t("Home")}</a>
            <a href="#about">{t("About DairyFlow")}</a>
            <a href="#features">{t("What We Offer")}</a>
            <a href="#how-it-works">{t("How It Works")}</a>
          </div>

          <div className="footer-links">
            <h4>{t("Get Started")}</h4>
            <a href="#about">{t("Know About Us")}</a>
            <a href="#features">{t("Our Features")}</a>
            <button onClick={onSignIn}>{t("Sign In")} →</button>
          </div>

          <div className="footer-note">
            <span>🌱</span>
            <h4>{t("Simple records. Better management.")}</h4>
            <p>{t("A digital step towards organized dairy operations.")}</p>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} DairyFlow by Raj Enterprises.{" "}
            {t("All rights reserved.")}
          </span>
          <span>{t("Designed by")} Amitash, Abhishek and Nisha</span>
        </div>
      </footer>
    </div>
  );
}
