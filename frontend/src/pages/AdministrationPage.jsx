
import { useLanguage } from "../context/LanguageContext.jsx";

const farmSections = [
  {
    page: "FarmFeed",
    icon: "🌾",
    title: "Feed & Nutrition",
    hindi: "चारा और पोषण",
    description: "Manage cattle feed and nutrition costs.",
    hindiDescription: "पशुओं के चारे और पोषण का खर्च देखें।",
  },
  {
    page: "FarmMedicine",
    icon: "💉",
    title: "Vaccination & Medicines",
    hindi: "टीकाकरण और दवाइयाँ",
    description: "Track medicines and vaccination costs.",
    hindiDescription: "दवाइयों और टीकाकरण का खर्च देखें।",
  },
  {
    page: "FarmStaff",
    icon: "👨‍🌾",
    title: "Staff Management",
    hindi: "कर्मचारी प्रबंधन",
    description: "Manage staff members and monthly salaries.",
    hindiDescription: "कर्मचारियों और मासिक वेतन का प्रबंधन करें।",
  },
  {
    page: "FarmInventory",
    icon: "📦",
    title: "Farm Inventory & Data",
    hindi: "फार्म स्टॉक और डेटा",
    description: "Track stock purchases and expenses.",
    hindiDescription: "स्टॉक की खरीदारी और खर्च का रिकॉर्ड रखें।",
  },
];

export default function AdministrationPage({
  setPage,
  customers,
  totalMilk,
  totalAmount,
  totalPresent,
  totalAbsent,
  bg,
  card,
  muted,
}) {
  const { t } = useLanguage();
  const isHindi = t("Home") !== "Home";
  const tr = (english, hindi) => isHindi ? hindi : english;

  const money = (amount) =>
    `₹${Number(amount || 0).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className={`max-w-7xl mx-auto px-4 py-8 ${bg}`}>
      <h1 className="text-3xl md:text-4xl font-bold">
        {tr("Administration", "प्रशासन")}
      </h1>

      <p className={`mt-2 ${muted}`}>
        {tr(
          "Manage and monitor your dairy operations.",
          "अपने डेयरी व्यवसाय का प्रबंधन और निगरानी करें।"
        )}
      </p>

      {/* Dashboard Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-8">
        {[
          [
            tr("Total Receivers", "कुल ग्राहक"),
            customers.length,
            "text-blue-500",
          ],
          [
            tr("Today's Milk", "आज का दूध"),
            `${Number(totalMilk || 0).toFixed(1)} L`,
            "text-green-500",
          ],
          [
            tr("Today's Estimated Sales", "आज की अनुमानित बिक्री"),
            money(totalAmount),
            "text-orange-500",
          ],
          [
            tr("Attendance Entries", "उपस्थिति रिकॉर्ड"),
            totalPresent + totalAbsent,
            "text-purple-500",
          ],
        ].map(([label, value, color]) => (
          <div
            key={label}
            className={`rounded-2xl border shadow-sm p-6 ${card}`}
          >
            <p className={muted}>{label}</p>
            <h2 className={`text-3xl font-bold mt-2 ${color}`}>
              {value}
            </h2>
          </div>
        ))}
      </div>

      {/* Farm Operations */}
      <section className="mt-12">
        <h2 className="text-2xl md:text-3xl font-bold">
          {tr(
            "Farm Operations & Management",
            "फार्म संचालन और प्रबंधन"
          )}
        </h2>

        <p className={`mt-2 mb-6 ${muted}`}>
          {tr(
            "Manage resources, staff and everyday farm activities.",
            "संसाधनों, कर्मचारियों और रोज़मर्रा के फार्म कार्यों का प्रबंधन करें।"
          )}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {farmSections.map((item) => (
            <button
              key={item.page}
              onClick={() => setPage(item.page)}
              className={`text-left rounded-2xl p-6 border shadow-sm hover:shadow-lg hover:-translate-y-1 transition duration-200 ${card}`}
            >
              <div className="flex justify-between items-center">
                <span className="text-4xl">{item.icon}</span>
                <span className="text-green-500 text-xl">↗</span>
              </div>

              <h3 className="text-xl font-bold mt-5">
                {tr(item.title, item.hindi)}
              </h3>

              <p className={`mt-2 text-sm leading-6 ${muted}`}>
                {tr(item.description, item.hindiDescription)}
              </p>

              <p className="text-green-500 font-semibold mt-5">
                {tr("Open Section →", "सेक्शन खोलें →")}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Administrative Sections */}
      <h2 className="text-2xl font-bold mt-12 mb-5">
        {tr("Administrative Sections", "प्रशासनिक अनुभाग")}
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {[
          [
            "AdminReceivers",
            "👥",
            "Receiver Management",
            "ग्राहक प्रबंधन",
            "View receiver details and contact information.",
            "ग्राहकों की जानकारी और संपर्क विवरण देखें।",
            "Open Management →",
            "प्रबंधन खोलें →",
          ],
          [
            "AdminAttendance",
            "📅",
            "Attendance Management",
            "उपस्थिति प्रबंधन",
            "Review Present and Absent records.",
            "उपस्थित और अनुपस्थित रिकॉर्ड देखें।",
            "View Attendance →",
            "उपस्थिति देखें →",
          ],
          [
            "AdminPayments",
            "💰",
            "Payment Management",
            "भुगतान प्रबंधन",
            "Review estimated milk payments.",
            "दूध के अनुमानित भुगतान देखें।",
            "View Payments →",
            "भुगतान देखें →",
          ],
          [
            "AdminExpenses", "🧾", "Expense Management", "खर्च प्रबंधन",
            "Save dairy expenses and include them in monthly reports.",
            "डेयरी के खर्च सेव करें और मासिक रिपोर्ट में शामिल करें।",
            "Manage Expenses →", "खर्च प्रबंधन →",
          ],
          [
            "AdminReports",
            "📊",
            "Reports",
            "रिपोर्ट",
            "View dairy summary and overall records.",
            "डेयरी का सारांश और सभी रिकॉर्ड देखें।",
            "View Reports →",
            "रिपोर्ट देखें →",
          ],
        ].map(
          ([
            page,
            icon,
            title,
            hindi,
            description,
            hindiDescription,
            action,
            hindiAction,
          ]) => (
            <button
              key={page}
              onClick={() => setPage(page)}
              className={`text-left rounded-2xl p-6 border shadow-sm hover:shadow-lg transition ${card}`}
            >
              <div className="text-4xl mb-4">{icon}</div>

              <h3 className="text-xl font-bold">
                {tr(title, hindi)}
              </h3>

              <p className={`mt-2 ${muted}`}>
                {tr(description, hindiDescription)}
              </p>

              <p className="text-green-500 font-semibold mt-4">
                {tr(action, hindiAction)}
              </p>
            </button>
          )
        )}
      </div>
    </div>
  );
}
