import React, { createContext, useContext, useEffect, useState } from "react";

const LanguageContext = createContext(null);

const translations = {
  en: {},
  hi: {
    // ---------- Navigation ----------
    "Home": "होम",
    "Dashboard": "डैशबोर्ड",
    "Administration": "प्रशासन",
    "Admin": "प्रशासन",
    "Menu": "मेन्यू",
    "Contact": "संपर्क",
    "Settings": "सेटिंग्स",
    "Sign out": "लॉग आउट",
    "Sign Out": "लॉग आउट",
    "Back to Home": "होम पर वापस जाएं",
    "Back to Administration": "प्रशासन पर वापस जाएं",
    "Back to Profile": "प्रोफ़ाइल पर वापस जाएं",

    // ---------- Dashboard / Admin ----------
    "Manage your dairy customers and daily records.": "अपने डेयरी ग्राहकों और दैनिक रिकॉर्ड को मैनेज करें।",
    "Manage and monitor your dairy operations.": "अपने डेयरी संचालन को मैनेज और मॉनिटर करें।",
    "Total Milk Today": "आज का कुल दूध",
    "Total Milk Receivers": "कुल दूध प्राप्तकर्ता",
    "Total Receivers": "कुल प्राप्तकर्ता",
    "Total Milk": "कुल दूध",
    "Estimated Payments": "अनुमानित भुगतान",
    "Attendance Entries": "उपस्थिति रिकॉर्ड",
    "Administrative Sections": "प्रशासनिक अनुभाग",
    "Receiver Management": "ग्राहक प्रबंधन",
    "Attendance Management": "उपस्थिति प्रबंधन",
    "Payment Management": "भुगतान प्रबंधन",
    "Reports": "रिपोर्ट",
    "View receiver details and contact information.": "ग्राहकों की जानकारी और संपर्क विवरण देखें।",
    "Review Present and Absent records.": "उपस्थित और अनुपस्थित रिकॉर्ड देखें।",
    "Review estimated milk payments.": "दूध के अनुमानित भुगतान देखें।",
    "View dairy summary and overall records.": "डेयरी का सारांश और सभी रिकॉर्ड देखें।",
    "Open Management": "प्रबंधन खोलें",
    "View Attendance": "उपस्थिति देखें",
    "View Payments": "भुगतान देखें",
    "View Reports": "रिपोर्ट देखें",
    "People": "लोग",
    "Milk Receivers": "दूध प्राप्तकर्ता",
    "Add or remove people who get milk.": "दूध लेने वाले लोगों को जोड़ें या हटाएं।",
    "Add someone new to your milk receiver list or remove a person who no longer receives milk.": "अपनी दूध प्राप्तकर्ता सूची में नया व्यक्ति जोड़ें या दूध लेना बंद करने वाले व्यक्ति को हटाएं।",
    "Add a Person": "व्यक्ति जोड़ें",
    "Remove a Person": "व्यक्ति हटाएं",
    "Customer Name": "ग्राहक का नाम",
    "Enter customer name": "ग्राहक का नाम दर्ज करें",
    "Phone Number": "फोन नंबर",
    "10-digit phone number": "10 अंकों का फोन नंबर",
    "Daily Milk (L)": "दैनिक दूध (लीटर)",
    "Today's milk price (automatic)": "आज के दूध की कीमत (स्वचालित)",
    "per litre": "प्रति लीटर",
    "This price is taken from the Home page. No need to enter it again.": "यह कीमत होम पेज से ली जाती है। इसे दोबारा दर्ज करने की जरूरत नहीं है।",
    "Estimated amount": "अनुमानित राशि",
    "Add Person": "व्यक्ति जोड़ें",
    "Your list updates as soon as you add or remove someone.": "किसी को जोड़ने या हटाने पर आपकी सूची तुरंत अपडेट होगी।",
    "ID": "आईडी",
    "Name": "नाम",
    "Phone": "फोन",
    "Milk": "दूध",
    "Rate (₹/L)": "दर (₹/लीटर)",
    "Amount": "राशि",
    "Action": "कार्य",
    "Removing…": "हटाया जा रहा है…",
    "− Remove": "− हटाएं",
    "Regular milk per delivery": "प्रति डिलीवरी नियमित दूध",
    "Regular delivery price": "नियमित डिलीवरी की कीमत",
    "Rate": "दर",
    "Management Modules": "प्रबंधन मॉड्यूल",
    "Milk Collection": "दूध संग्रह",
    "Attendance": "उपस्थिति",
    "Payments": "भुगतान",
    "Open Milk Collection details →": "दूध संग्रह का विवरण खोलें →",
    "Open Attendance details →": "उपस्थिति का विवरण खोलें →",
    "Open Payments details →": "भुगतान का विवरण खोलें →",
    "Open Reports details →": "रिपोर्ट का विवरण खोलें →",
    "Search by name or phone...": "नाम या फोन नंबर से खोजें...",
    "Search by name or phone number": "नाम या फोन नंबर से खोजें",
    "No Milk Receiver found.": "कोई दूध प्राप्तकर्ता नहीं मिला।",
    "No buyers match your search.": "आपकी खोज से कोई ग्राहक नहीं मिला।",
    "Your buyer list is empty.": "आपकी ग्राहक सूची खाली है।",
    "Buyer Contacts": "ग्राहक संपर्क",
    "View Profile →": "प्रोफ़ाइल देखें →",
    "Calendar": "कैलेंडर",
    "Save Price": "कीमत सेव करें",
    "Cancel": "रद्द करें",
    "Edit Price": "कीमत बदलें",
    "DairyFlow Menu": "डेयरीफ्लो मेन्यू",
    "Access your dairy management modules.": "अपने डेयरी प्रबंधन मॉड्यूल खोलें।",
    "View and manage": "देखें और मैनेज करें",
    "Purchase Amounts": "खरीद राशि",
    "Dairy Reports": "डेयरी रिपोर्ट",

    // ---------- Settings ----------
    "Customize and manage your DairyFlow application.": "अपने डेयरीफ्लो एप्लिकेशन को कस्टमाइज़ और मैनेज करें।",
    "Appearance": "दिखावट",
    "Theme": "थीम",
    "Switch between light and dark mode.": "लाइट और डार्क मोड के बीच बदलें।",
    "Light Theme": "लाइट थीम",
    "Dark Theme": "डार्क थीम",
    "Current theme:": "वर्तमान थीम:",
    "Dark Mode": "डार्क मोड",
    "Light Mode": "लाइट मोड",
    "Manager Profile": "मैनेजर प्रोफ़ाइल",
    "Update your manager information.": "मैनेजर की जानकारी अपडेट करें।",
    "Manager Name": "मैनेजर का नाम",
    "Manager Email": "मैनेजर का ईमेल",
    "Enter manager name": "मैनेजर का नाम दर्ज करें",
    "Enter manager email": "मैनेजर का ईमेल दर्ज करें",
    "Save Profile": "प्रोफ़ाइल सेव करें",
    "Profile saved successfully!": "प्रोफ़ाइल सफलतापूर्वक सेव हो गई!",
    "Notifications": "नोटिफिकेशन",
    "Manage notification preferences.": "नोटिफिकेशन की सेटिंग्स मैनेज करें।",
    "Milk Collection Notifications": "दूध संग्रह नोटिफिकेशन",
    "Notifications about milk collection records.": "दूध संग्रह रिकॉर्ड से संबंधित नोटिफिकेशन।",
    "Attendance Notifications": "उपस्थिति नोटिफिकेशन",
    "Notifications about attendance records.": "उपस्थिति रिकॉर्ड से संबंधित नोटिफिकेशन।",
    "Payment Notifications": "भुगतान नोटिफिकेशन",
    "Notifications about payment records.": "भुगतान रिकॉर्ड से संबंधित नोटिफिकेशन।",
    "Preferences": "प्राथमिकताएं",
    "Default Milk Unit": "दूध की डिफ़ॉल्ट इकाई",
    "Currency": "मुद्रा",
    "Save Preferences": "प्राथमिकताएं सेव करें",
    "Data & Privacy": "डेटा और गोपनीयता",
    "Reset Settings": "सेटिंग्स रीसेट करें",
    "About DairyFlow": "डेयरीफ्लो के बारे में",
    "Search": "खोजें",

    // ---------- Login ----------
    "Email": "ईमेल",
    "Password": "पासवर्ड",
    "Enter your email": "अपना ईमेल दर्ज करें",
    "Enter your password": "अपना पासवर्ड दर्ज करें",
    "Sign In": "लॉग इन करें",
    "Signing in…": "लॉग इन हो रहा है…",
    "Smart dairy management made simple.": "स्मार्ट डेयरी प्रबंधन अब आसान।",
    "Your session lasts 60 minutes.": "आपका सेशन 60 मिनट तक रहेगा।",
    "Simple. Smart. Reliable dairy management.": "सरल। स्मार्ट। भरोसेमंद डेयरी प्रबंधन।",
    "Welcome back": "वापसी पर स्वागत है",
    "Forgot password?": "पासवर्ड भूल गए?",
    "Remember me": "मुझे याद रखें",

    // ---------- App messages (alerts, loading, errors) ----------
    "Please enter a valid non-negative milk price.": "कृपया दूध की सही कीमत दर्ज करें (0 या उससे अधिक)।",
    "Please enter the customer name and phone number.": "कृपया ग्राहक का नाम और फोन नंबर दर्ज करें।",
    "Please enter a valid 10-digit phone number.": "कृपया 10 अंकों का सही फोन नंबर दर्ज करें।",
    "A customer with this phone number already exists.": "इस फोन नंबर वाला ग्राहक पहले से मौजूद है।",
    "Please enter a valid milk quantity greater than 0.": "कृपया 0 से अधिक दूध की सही मात्रा दर्ज करें।",
    "Customer added successfully!": "ग्राहक सफलतापूर्वक जोड़ दिया गया!",
    "Failed to add customer. Please try again.": "ग्राहक जोड़ने में विफल। कृपया फिर से कोशिश करें।",
    "Remove {name} from Milk Receivers?": "क्या आप {name} को दूध प्राप्तकर्ताओं से हटाना चाहते हैं?",
    "Unable to remove this buyer. Please try again.": "इस ग्राहक को हटाया नहीं जा सका। कृपया फिर से कोशिश करें।",
    "Signed out locally. Server session revocation failed.": "इस डिवाइस पर लॉग आउट हो गया, लेकिन सर्वर सेशन समाप्त नहीं हो सका।",
    "Unable to load saved daily totals:": "सेव किए गए दैनिक आँकड़े लोड नहीं हो सके:",
    "Loading saved daily totals…": "सेव किए गए दैनिक आँकड़े लोड हो रहे हैं…",
    "Change language": "भाषा बदलें",

    // ---------- Landing page: navbar & hero ----------
    "About": "हमारे बारे में",
    "What We Offer": "हमारी सेवाएं",
    "How It Works": "यह कैसे काम करता है",
    "Features": "विशेषताएं",
    "Get Started": "शुरू करें",
    "Discover DairyFlow": "डेयरीफ्लो के बारे में जानें",
    "A SMARTER WAY TO MANAGE YOUR DAIRY": "डेयरी मैनेज करने का एक बेहतर तरीका",
    "Dairy Management,": "डेयरी प्रबंधन,",
    "Made": "अब",
    "Simple.": "आसान।",
    "Welcome to DairyFlow — a simple and organized way to manage your daily milk delivery business. Move beyond handwritten registers and keep your customer records, milk quantities, attendance and payments together in one place.": "DairyFlow में आपका स्वागत है — आपके रोज़ के दूध वितरण के कारोबार को संभालने का एक आसान और व्यवस्थित तरीका। हाथ से लिखे रजिस्टरों से आगे बढ़ें और ग्राहकों का रिकॉर्ड, दूध की मात्रा, उपस्थिति और भुगतान एक ही जगह रखें।",
    "Organized records": "व्यवस्थित रिकॉर्ड",
    "Easy tracking": "आसान ट्रैकिंग",
    "Simple management": "आसान प्रबंधन",
    "DAILY DAIRY MANAGEMENT": "दैनिक डेयरी प्रबंधन",
    "Your Dairy at a Glance": "आपकी डेयरी एक नज़र में",
    "Fresh milk, organized records.": "ताज़ा दूध, व्यवस्थित रिकॉर्ड।",
    "Daily delivery records": "दैनिक डिलीवरी रिकॉर्ड",
    "Organized billing": "व्यवस्थित बिलिंग",

    // ---------- Landing page: about ----------
    "GET TO KNOW US": "हमें जानें",
    "What is DairyFlow?": "DairyFlow क्या है?",
    "A simple digital solution for everyday dairy business management.": "रोज़मर्रा के डेयरी कारोबार को संभालने का एक आसान डिजिटल समाधान।",
    "From Daily Deliveries": "रोज़ की डिलीवरी से",
    "To Organized Records": "व्यवस्थित रिकॉर्ड तक",
    "Simple by Design": "बनावट से ही सरल",
    "Made for everyday use": "रोज़ के इस्तेमाल के लिए बना",
    "Less paperwork. More organized work.": "कम कागज़ी काम। ज़्यादा व्यवस्थित काम।",
    "Managing a dairy business involves keeping track of several things every single day — which customers received milk, how much milk was delivered, who has made a payment and what is still pending.": "डेयरी का कारोबार चलाने में हर दिन कई बातों का हिसाब रखना पड़ता है — किन ग्राहकों को दूध मिला, कितना दूध दिया गया, किसने भुगतान किया और क्या बाकी है।",
    "Traditionally, these details are maintained in notebooks and registers. Finding old records, calculating monthly quantities and checking payments can take valuable time.": "परंपरागत रूप से यह सब कॉपियों और रजिस्टरों में लिखा जाता है। पुराने रिकॉर्ड ढूंढने, महीने भर की मात्रा जोड़ने और भुगतान जांचने में कीमती समय लग जाता है।",
    "DairyFlow makes this process easier.": "DairyFlow इस काम को आसान बनाता है।",
    "It brings important dairy records together in one organized digital platform, helping reduce manual paperwork and making everyday management simpler.": "यह डेयरी के ज़रूरी रिकॉर्ड एक व्यवस्थित डिजिटल प्लेटफ़ॉर्म पर लाता है, जिससे हाथ का कागज़ी काम घटता है और रोज़ का प्रबंधन आसान होता है।",
    "Replace scattered handwritten records": "बिखरे हुए हाथ से लिखे रिकॉर्ड की जगह लें",
    "Keep daily milk delivery information together": "दूध डिलीवरी की रोज़ की जानकारी एक जगह रखें",
    "Find customer records more conveniently": "ग्राहक रिकॉर्ड आसानी से खोजें",
    "Make everyday dairy management easier": "रोज़ का डेयरी प्रबंधन आसान बनाएं",

    // ---------- Landing page: features ----------
    "EVERYTHING IN ONE PLACE": "सब कुछ एक ही जगह",
    "What can you do with DairyFlow?": "DairyFlow से आप क्या कर सकते हैं?",
    "All the essential records your daily dairy business needs, organized in one place.": "आपके रोज़ के डेयरी कारोबार के सभी ज़रूरी रिकॉर्ड, एक ही जगह व्यवस्थित।",
    "Daily Attendance": "दैनिक उपस्थिति",
    "Keep a clear record of daily milk deliveries. Easily mark whether a customer received milk or not.": "रोज़ की दूध डिलीवरी का साफ़ रिकॉर्ड रखें। आसानी से चिह्नित करें कि ग्राहक को दूध मिला या नहीं।",
    "Milk Quantity Tracking": "दूध की मात्रा का हिसाब",
    "Record the exact quantity of milk delivered. Update litres whenever a customer's daily requirement changes.": "दिए गए दूध की सही मात्रा दर्ज करें। ग्राहक की रोज़ की ज़रूरत बदलने पर लीटर अपडेट करें।",
    "Customer Records": "ग्राहक रिकॉर्ड",
    "Keep customer information and their delivery history organized in one convenient place.": "ग्राहकों की जानकारी और उनकी डिलीवरी का इतिहास एक आसान जगह पर व्यवस्थित रखें।",
    "Maintain payment records and keep track of customer bills without depending on handwritten calculations.": "हाथ के हिसाब पर निर्भर रहे बिना भुगतान के रिकॉर्ड रखें और ग्राहकों के बिल पर नज़र रखें।",
    "Reports & Summary": "रिपोर्ट और सारांश",
    "View organized records and understand milk deliveries, quantities and payments through reports.": "व्यवस्थित रिकॉर्ड देखें और रिपोर्ट के ज़रिए दूध डिलीवरी, मात्रा और भुगतान को समझें।",
    "Downloadable Records": "डाउनलोड करने योग्य रिकॉर्ड",
    "Generate individual customer records and keep useful reports available whenever needed.": "हर ग्राहक का अलग रिकॉर्ड बनाएं और काम की रिपोर्ट ज़रूरत पड़ने पर तैयार रखें।",

    // ---------- Landing page: how it works ----------
    "A SIMPLE PROCESS": "एक आसान प्रक्रिया",
    "How DairyFlow Works": "DairyFlow कैसे काम करता है",
    "Keep your everyday dairy records organized in a few simple steps.": "कुछ आसान चरणों में अपने रोज़ के डेयरी रिकॉर्ड व्यवस्थित रखें।",
    "Manage Customers": "ग्राहकों को मैनेज करें",
    "Keep customer details organized and easily access individual customer records.": "ग्राहकों की जानकारी व्यवस्थित रखें और हर ग्राहक का रिकॉर्ड आसानी से खोलें।",
    "Record Daily Deliveries": "रोज़ की डिलीवरी दर्ज करें",
    "Update attendance and milk quantities according to each day's delivery.": "हर दिन की डिलीवरी के अनुसार उपस्थिति और दूध की मात्रा अपडेट करें।",
    "View Your Records": "अपने रिकॉर्ड देखें",
    "Check payment information and access organized reports whenever required.": "भुगतान की जानकारी जांचें और ज़रूरत पड़ने पर व्यवस्थित रिपोर्ट खोलें।",

    // ---------- Landing page: benefits ----------
    "WHY DAIRYFLOW?": "DAIRYFLOW क्यों?",
    "Bring simplicity to your everyday dairy work.": "अपने रोज़ के डेयरी काम में सरलता लाएं।",
    "Your time is valuable. Your records matter. DairyFlow helps bring both together with a clean, convenient and organized way to manage daily operations.": "आपका समय कीमती है। आपके रिकॉर्ड मायने रखते हैं। DairyFlow रोज़ के कामकाज को साफ़, सुविधाजनक और व्यवस्थित तरीके से संभालकर दोनों को जोड़ता है।",
    "Everything together": "सब कुछ एक साथ",
    "Important dairy records in one place.": "डेयरी के ज़रूरी रिकॉर्ड एक जगह।",
    "Easy to understand": "समझने में आसान",
    "A simple interface for everyday tasks.": "रोज़ के कामों के लिए सरल इंटरफ़ेस।",
    "Better record keeping": "बेहतर रिकॉर्ड रखना",
    "Keep track of deliveries and payments.": "डिलीवरी और भुगतान का हिसाब रखें।",
    "Convenient access": "सुविधाजनक पहुंच",
    "Find the information you need more easily.": "ज़रूरी जानकारी आसानी से पाएं।",

    // ---------- Landing page: CTA & footer ----------
    "WELCOME TO DAIRYFLOW": "DAIRYFLOW में आपका स्वागत है",
    "Make dairy management": "डेयरी प्रबंधन को बनाएं",
    "a little more effortless.": "थोड़ा और आसान।",
    "Start managing your daily dairy records in a simpler, smarter and more organized way.": "अपने रोज़ के डेयरी रिकॉर्ड को आसान, स्मार्ट और व्यवस्थित तरीके से मैनेज करना शुरू करें।",
    "Sign In to DairyFlow": "DairyFlow में लॉग इन करें",
    "Making everyday dairy business management simpler, clearer and more organized.": "रोज़ के डेयरी कारोबार का प्रबंधन आसान, साफ़ और व्यवस्थित बनाना।",
    "Explore": "खोजें",
    "Know About Us": "हमारे बारे में जानें",
    "Our Features": "हमारी विशेषताएं",
    "Simple records. Better management.": "सरल रिकॉर्ड। बेहतर प्रबंधन।",
    "A digital step towards organized dairy operations.": "व्यवस्थित डेयरी संचालन की ओर एक डिजिटल कदम।",
    "All rights reserved.": "सर्वाधिकार सुरक्षित।",
    "Designed by": "डिज़ाइन किया गया:",

    // ---------- Status / common ----------
    "Call": "कॉल करें",
    "Present": "उपस्थित",
    "Absent": "अनुपस्थित",
    "Unmarked": "चिह्नित नहीं",
    "Today": "आज",
    "Yesterday": "कल",
    "Save": "सेव करें",
    "Delete": "हटाएं",
    "Edit": "बदलें",
    "Close": "बंद करें",
    "Loading…": "लोड हो रहा है…",
    "Please try again.": "कृपया फिर से कोशिश करें।",
    "No records found.": "कोई रिकॉर्ड नहीं मिला।"
  }
};

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    const saved = localStorage.getItem("dairyflow_language");
    return saved === "hi" ? "hi" : "en";
  });

  useEffect(() => {
    localStorage.setItem("dairyflow_language", language);
    document.documentElement.lang = language === "hi" ? "hi" : "en";
  }, [language]);

  // t("English text") -> Hindi text when language is "hi".
  // Falls back to the English text if no translation exists.
  const t = (text) => {
    if (language === "en") return text;
    return translations.hi[text] || text;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }

  return context;
}
