import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type AppLanguage = "en" | "te" | "hi";

const STORAGE_KEY = "aushadhara_language";

const languageLabels: Record<AppLanguage, string> = {
  en: "English",
  te: "తెలుగు",
  hi: "हिन्दी",
};

const translations: Record<AppLanguage, Record<string, string>> = {
  en: {
    patientArea: "Patient Area",
    pharmacist: "Pharmacist",
    delivery: "Delivery",
    admin: "Admin",
    signIn: "Sign In",
    signUp: "Sign Up",
    language: "Language",
    logOut: "Log out",
  },
  te: {
    patientArea: "రోగి విభాగం",
    pharmacist: "ఫార్మసిస్ట్",
    delivery: "డెలివరీ",
    admin: "అడ్మిన్",
    signIn: "సైన్ ఇన్",
    signUp: "సైన్ అప్",
    language: "భాష",
    logOut: "లాగ్ అవుట్",
  },
  hi: {
    patientArea: "रोगी क्षेत्र",
    pharmacist: "फार्मासिस्ट",
    delivery: "डिलीवरी",
    admin: "एडमिन",
    signIn: "साइन इन",
    signUp: "साइन अप",
    language: "भाषा",
    logOut: "लॉग आउट",
  },
};

type LanguageContextValue = {
  language: AppLanguage;
  setLanguage: (language: AppLanguage) => void;
  t: (key: string, fallback?: string) => string;
  tt: (text: string) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<AppLanguage>("en");

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "en" || stored === "te" || stored === "hi") {
      setLanguage(stored);
    }
  }, []);

  const updateLanguage = (nextLanguage: AppLanguage) => {
    setLanguage(nextLanguage);
    localStorage.setItem(STORAGE_KEY, nextLanguage);
  };

  const value = useMemo<LanguageContextValue>(() => {
    const phraseTranslations: Record<AppLanguage, Record<string, string>> = {
      en: {},
      te: {
        "Rapid Emergency Delivery Network": "త్వరిత అత్యవసర డెలివరీ నెట్‌వర్క్",
        "Critical Medicines.": "అత్యవసర మందులు.",
        "Delivered in Minutes.": "నిమిషాల్లో డెలివరీ.",
        "Aushadhara connects you instantly with nearby pharmacies and rapid delivery partners for urgent medical supplies and prescriptions.":
          "అత్యవసర మెడికల్ సరఫరాలు మరియు ప్రిస్క్రిప్షన్‌ల కోసం ఆుషధార మీను సమీప ఫార్మసీలు మరియు వేగవంతమైన డెలివరీ భాగస్వాములతో వెంటనే కలుపుతుంది.",
        "Enter Patient Area": "రోగి విభాగంలోకి ప్రవేశించండి",
        "Partner With Us": "మాతో భాగస్వామ్యం చేయండి",
        "Search Medicines": "మందులు వెతకండి",
        "My Reservations": "నా రిజర్వేషన్లు",
        "Emergency Requests": "అత్యవసర అభ్యర్థనలు",
        "Sign In": "సైన్ ఇన్",
        "Sign Up": "సైన్ అప్",
        "Welcome back, User": "స్వాగతం, యూజర్",
        "Manage your medical supplies and reservations.": "మీ మెడికల్ సరఫరాలు మరియు రిజర్వేషన్లను నిర్వహించండి.",
        "Live Location Tracking": "ప్రత్యక్ష స్థానం ట్రాకింగ్",
        "Open Camera (Medicine Strip Scanner)": "కెమెరా తెరవండి (మెడిసిన్ స్ట్రిప్ స్కానర్)",
        "Upload Prescription / Gallery": "ప్రిస్క్రిప్షన్ / గ్యాలరీ అప్‌లోడ్ చేయండి",
        "Order": "ఆర్డర్",
        "Reserve": "రిజర్వ్",
        "Reservation History": "రిజర్వేషన్ చరిత్ర",
        "No reservation history yet.": "ఇంకా రిజర్వేషన్ చరిత్ర లేదు.",
        "No orders yet.": "ఇంకా ఆర్డర్లు లేవు.",
        "No pending requests.": "పెండింగ్ అభ్యర్థనలు లేవు.",
        "Apply as Delivery Partner": "డెలివరీ భాగస్వామిగా దరఖాస్తు చేయండి",
        "Delivery Partner Area": "డెలివరీ భాగస్వామి విభాగం",
        "Apply": "దరఖాస్తు చేయండి",
        "Application Pending": "దరఖాస్తు పెండింగ్‌లో ఉంది",
        "Rider Dashboard": "రైడర్ డ్యాష్‌బోర్డ్",
        "GO ON DUTY": "డ్యూటీ ఆన్ చేయండి",
        "GO OFF DUTY": "డ్యూటీ ఆఫ్ చేయండి",
        "Assigned To You": "మీకు కేటాయించబడినవి",
        "Admin Control Center": "అడ్మిన్ కంట్రోల్ సెంటర్",
        "Access Denied. Admins only.": "ప్రవేశం నిరాకరించబడింది. అడ్మిన్‌లకు మాత్రమే.",
        "Pharmacies": "ఫార్మసీలు",
        "Delivery Partners": "డెలివరీ భాగస్వాములు",
        "Approve": "ఆమోదించు",
        "No pending pharmacy applications.": "పెండింగ్ ఫార్మసీ దరఖాస్తులు లేవు.",
        "No pending delivery applications.": "పెండింగ్ డెలివరీ దరఖాస్తులు లేవు.",
        "Partner With Aushadhara": "ఆుషధారతో భాగస్వామ్యం చేయండి",
        "Register your pharmacy to join the emergency network.": "అత్యవసర నెట్‌వర్క్‌లో చేరడానికి మీ ఫార్మసీని నమోదు చేయండి.",
        "Submit Application": "దరఖాస్తు సమర్పించండి",
        "Application Under Review": "దరఖాస్తు పరిశీలనలో ఉంది",
        "Inventory": "ఇన్వెంటరీ",
        "Reserved Medicines": "రిజర్వ్ చేసిన మందులు",
        "Orders": "ఆర్డర్లు",
        "Manage Medicines": "మందులను నిర్వహించండి",
        "Add Medicine": "మందు చేర్చండి",
        "Sign in to Aushadhara": "ఆుషధారలో సైన్ ఇన్ చేయండి",
        "Sign in securely using OTP.": "OTP తో సురక్షితంగా సైన్ ఇన్ చేయండి.",
        "Email": "ఈమెయిల్",
        "OTP Code": "OTP కోడ్",
        "Send OTP": "OTP పంపండి",
        "Verify & Sign in": "ధృవీకరించి సైన్ ఇన్ చేయండి",
        "Create an account": "ఖాతా సృష్టించండి",
        "Sign up securely using OTP verification.": "OTP ధృవీకరణతో సురక్షితంగా సైన్ అప్ చేయండి.",
        "First name": "మొదటి పేరు",
        "Last name": "చివరి పేరు",
        "Verify & Create Account": "ధృవీకరించి ఖాతా సృష్టించండి",
        "Already have an account?": "ఇప్పటికే ఖాతా ఉందా?",
        "Don’t have an account?": "ఖాతా లేదా?",
        "30-Minute Reservations": "30 నిమిషాల రిజర్వేషన్లు",
        "Verified Pharmacies": "ధృవీకరించిన ఫార్మసీలు",
        "Emergency Dispatch": "అత్యవసర డిస్పాచ్",
        "Reserve critical medicines instantly and pick them up without waiting in line.":
          "అత్యవసర మందులను వెంటనే రిజర్వ్ చేసి, క్యూలో నిలబడకుండా పొందండి.",
        "All partners are strictly vetted and licensed, ensuring genuine supplies.":
          "అన్ని భాగస్వాములు కఠినంగా పరిశీలించి, లైసెన్స్ పొందినవారే.",
        "1-click high-priority delivery using our network of rapid delivery agents.":
          "మా వేగవంతమైన డెలివరీ నెట్‌వర్క్‌తో 1-క్లిక్ హై-ప్రైయారిటీ డెలివరీ.",
      },
      hi: {
        "Rapid Emergency Delivery Network": "तेज़ आपातकालीन डिलीवरी नेटवर्क",
        "Critical Medicines.": "महत्वपूर्ण दवाएँ।",
        "Delivered in Minutes.": "मिनटों में डिलीवरी।",
        "Aushadhara connects you instantly with nearby pharmacies and rapid delivery partners for urgent medical supplies and prescriptions.":
          "आपातकालीन चिकित्सा सामग्री और प्रिस्क्रिप्शन के लिए औषधारा आपको तुरंत पास की फार्मेसी और तेज़ डिलीवरी पार्टनर्स से जोड़ता है।",
        "Enter Patient Area": "रोगी क्षेत्र में जाएँ",
        "Partner With Us": "हमारे साथ पार्टनर बनें",
        "Search Medicines": "दवाएँ खोजें",
        "My Reservations": "मेरे रिज़र्वेशन",
        "Emergency Requests": "आपातकालीन अनुरोध",
        "Sign In": "साइन इन",
        "Sign Up": "साइन अप",
        "Welcome back, User": "वापसी पर स्वागत है, यूज़र",
        "Manage your medical supplies and reservations.": "अपनी चिकित्सा सामग्री और रिज़र्वेशन प्रबंधित करें।",
        "Live Location Tracking": "लाइव लोकेशन ट्रैकिंग",
        "Open Camera (Medicine Strip Scanner)": "कैमरा खोलें (मेडिसिन स्ट्रिप स्कैनर)",
        "Upload Prescription / Gallery": "प्रिस्क्रिप्शन / गैलरी अपलोड करें",
        "Order": "ऑर्डर",
        "Reserve": "रिज़र्व",
        "Reservation History": "रिज़र्वेशन इतिहास",
        "No reservation history yet.": "अभी कोई रिज़र्वेशन इतिहास नहीं है।",
        "No orders yet.": "अभी कोई ऑर्डर नहीं है।",
        "No pending requests.": "कोई लंबित अनुरोध नहीं।",
        "Apply as Delivery Partner": "डिलीवरी पार्टनर के रूप में आवेदन करें",
        "Delivery Partner Area": "डिलीवरी पार्टनर क्षेत्र",
        "Apply": "आवेदन करें",
        "Application Pending": "आवेदन लंबित है",
        "Rider Dashboard": "राइडर डैशबोर्ड",
        "GO ON DUTY": "ड्यूटी पर जाएँ",
        "GO OFF DUTY": "ड्यूटी बंद करें",
        "Assigned To You": "आपको सौंपे गए",
        "Admin Control Center": "एडमिन कंट्रोल सेंटर",
        "Access Denied. Admins only.": "प्रवेश निषिद्ध। केवल एडमिन।",
        "Pharmacies": "फार्मेसियाँ",
        "Delivery Partners": "डिलीवरी पार्टनर्स",
        "Approve": "स्वीकृत करें",
        "No pending pharmacy applications.": "कोई लंबित फार्मेसी आवेदन नहीं।",
        "No pending delivery applications.": "कोई लंबित डिलीवरी आवेदन नहीं।",
        "Partner With Aushadhara": "औषधारा के साथ पार्टनर बनें",
        "Register your pharmacy to join the emergency network.": "आपातकालीन नेटवर्क से जुड़ने के लिए अपनी फार्मेसी रजिस्टर करें।",
        "Submit Application": "आवेदन जमा करें",
        "Application Under Review": "आवेदन समीक्षा में है",
        "Inventory": "इन्वेंटरी",
        "Reserved Medicines": "रिज़र्व की गई दवाएँ",
        "Orders": "ऑर्डर्स",
        "Manage Medicines": "दवाइयों का प्रबंधन करें",
        "Add Medicine": "दवा जोड़ें",
        "Sign in to Aushadhara": "औषधारा में साइन इन करें",
        "Sign in securely using OTP.": "OTP के साथ सुरक्षित साइन इन करें।",
        "Email": "ईमेल",
        "OTP Code": "OTP कोड",
        "Send OTP": "OTP भेजें",
        "Verify & Sign in": "सत्यापित करें और साइन इन करें",
        "Create an account": "खाता बनाएं",
        "Sign up securely using OTP verification.": "OTP सत्यापन के साथ सुरक्षित साइन अप करें।",
        "First name": "पहला नाम",
        "Last name": "अंतिम नाम",
        "Verify & Create Account": "सत्यापित करें और खाता बनाएं",
        "Already have an account?": "क्या आपका खाता पहले से है?",
        "Don’t have an account?": "क्या आपका खाता नहीं है?",
        "30-Minute Reservations": "30-मिनट रिज़र्वेशन",
        "Verified Pharmacies": "सत्यापित फार्मेसी",
        "Emergency Dispatch": "आपातकालीन डिस्पैच",
        "Reserve critical medicines instantly and pick them up without waiting in line.":
          "महत्वपूर्ण दवाएँ तुरंत रिज़र्व करें और बिना लाइन में लगे प्राप्त करें।",
        "All partners are strictly vetted and licensed, ensuring genuine supplies.":
          "सभी पार्टनर्स सख्ती से सत्यापित और लाइसेंसधारी हैं।",
        "1-click high-priority delivery using our network of rapid delivery agents.":
          "हमारे तेज़ डिलीवरी नेटवर्क से 1-क्लिक हाई-प्रायोरिटी डिलीवरी।",
      },
    };

    return {
      language,
      setLanguage: updateLanguage,
      t: (key: string, fallback?: string) => translations[language][key] || fallback || translations.en[key] || key,
      tt: (text: string) => phraseTranslations[language][text] || text,
    };
  }, [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return context;
}

export function getLanguageLabel(language: AppLanguage) {
  return languageLabels[language];
}
