import { useState, useRef, useEffect } from "react";
import { MessageSquare, Send, Bot, AlertTriangle, ShieldAlert, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useChatbot } from "@/hooks/use-chatbot";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/lib/language";
import { AutoText } from "@/components/i18n/AutoText";

type Message = {
  role: "user" | "bot";
  text: string;
  severity?: "MILD" | "MODERATE" | "SEVERE";
  suggestionLabel?: string;
  hospitals?: Array<{
    id: number;
    name: string;
    address: string;
    distanceKm: number;
    lat: number;
    lng: number;
  }>;
  recommendedDoctors?: Array<{
    doctorId: number;
    doctorName: string;
    specialization: string;
    experienceYears: number;
    hospitalId: number;
    hospitalName: string;
    hospitalLat: number;
    hospitalLng: number;
    distanceKm: number;
  }>;
};

export function ChatbotDrawer() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { language } = useLanguage();

  const chatText = {
    en: {
      welcome:
        "Hello. Describe your symptoms. Note: I am an AI, not a doctor. Seek immediate help for emergencies.",
      title: "Aushadhara Triage AI",
      subtitle: "Symptom Assessment",
      disclaimer: "Disclaimer: AI is not a doctor. In emergency, dial 108.",
      nearestCenters: "Nearest Centers",
      recommendedDoctors: "Recommended Doctors Nearby",
      networkError: "Sorry, I am having trouble connecting to the network right now.",
      callEmergency: "Call Emergency 108",
      describeSymptoms: "Describe symptoms...",
      hospital: "Hospital",
      chooseAction: "Choose an action",
      navigate: "Navigate",
      loadingDoctors: "Loading Doctors...",
      bookAppointment: "Book Appointment",
      selectedHospital: "Selected hospital",
      patientName: "Patient name",
      noDoctors: "No doctors available in this hospital.",
      years: "years",
      cancel: "Cancel",
      location: "Location",
      severity: "SEVERITY",
    },
    te: {
      welcome:
        "నమస్కారం. మీ లక్షణాలను వివరించండి. గమనిక: నేను AI మాత్రమే, వైద్యుడు కాదు. అత్యవసర పరిస్థితుల్లో వెంటనే సహాయం పొందండి.",
      title: "ఆుషధార ట్రయాజ్ AI",
      subtitle: "లక్షణాల అంచనా",
      disclaimer: "గమనిక: AI వైద్యుడు కాదు. అత్యవసరమైతే 108 కి కాల్ చేయండి.",
      nearestCenters: "సమీప వైద్య కేంద్రాలు",
      recommendedDoctors: "సమీప సిఫార్సు చేసిన వైద్యులు",
      networkError: "క్షమించండి, ప్రస్తుతం నెట్‌వర్క్‌కు కనెక్ట్ కావడం లేదు.",
      callEmergency: "అత్యవసర కాల్ 108",
      describeSymptoms: "లక్షణాలను వివరించండి...",
      hospital: "ఆసుపత్రి",
      chooseAction: "ఒక చర్యను ఎంచుకోండి",
      navigate: "నావిగేట్ చేయండి",
      loadingDoctors: "వైద్యులను లోడ్ చేస్తున్నాం...",
      bookAppointment: "అపాయింట్మెంట్ బుక్ చేయండి",
      selectedHospital: "ఎంచుకున్న ఆసుపత్రి",
      patientName: "రోగి పేరు",
      noDoctors: "ఈ ఆసుపత్రిలో వైద్యులు లేరు.",
      years: "సంవత్సరాలు",
      cancel: "రద్దు",
      location: "ప్రాంతం",
      severity: "తీవ్రత",
    },
    hi: {
      welcome: "नमस्ते। अपने लक्षण बताइए। नोट: मैं AI हूँ, डॉक्टर नहीं। आपात स्थिति में तुरंत मदद लें।",
      title: "औषधारा ट्रायाज AI",
      subtitle: "लक्षण मूल्यांकन",
      disclaimer: "अस्वीकरण: AI डॉक्टर नहीं है। आपातकाल में 108 डायल करें।",
      nearestCenters: "निकटतम चिकित्सा केंद्र",
      recommendedDoctors: "पास के सुझाए गए डॉक्टर",
      networkError: "माफ़ कीजिए, अभी नेटवर्क से कनेक्ट होने में समस्या हो रही है।",
      callEmergency: "आपातकालीन कॉल 108",
      describeSymptoms: "लक्षण लिखें...",
      hospital: "अस्पताल",
      chooseAction: "एक विकल्प चुनें",
      navigate: "नेविगेट करें",
      loadingDoctors: "डॉक्टर लोड हो रहे हैं...",
      bookAppointment: "अपॉइंटमेंट बुक करें",
      selectedHospital: "चयनित अस्पताल",
      patientName: "मरीज का नाम",
      noDoctors: "इस अस्पताल में कोई डॉक्टर उपलब्ध नहीं है।",
      years: "वर्ष",
      cancel: "रद्द करें",
      location: "स्थान",
      severity: "गंभीरता",
    },
  }[language];

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([{ role: "bot", text: chatText.welcome }]);

  const chatMutation = useChatbot();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedHospital, setSelectedHospital] = useState<{
    id: number;
    name: string;
    lat: number;
    lng: number;
  } | null>(null);
  const [isHospitalActionOpen, setIsHospitalActionOpen] = useState(false);
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [patientName, setPatientName] = useState("");
  const [lastSymptom, setLastSymptom] = useState("");
  const [isBooking, setIsBooking] = useState(false);
  const [hospitalDoctors, setHospitalDoctors] = useState<
    Array<{
      id: number;
      name: string;
      specialization: string;
      experienceYears: number;
      isAvailable: boolean;
    }>
  >([]);
  const [isDoctorsLoading, setIsDoctorsLoading] = useState(false);

  useEffect(() => {
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (position) =>
        setUserCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }),
      () => {},
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0]?.role === "bot") {
        return [{ role: "bot", text: chatText.welcome }];
      }
      return prev;
    });
  }, [chatText.welcome]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || chatMutation.isPending) return;

    const userMsg = input;
    setLastSymptom(userMsg);
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: userMsg }]);

    try {
      const res = await chatMutation.mutateAsync({ content: userMsg, language });
      let hospitals: Message["hospitals"] = undefined;
      let suggestionLabel: string | undefined;
      let recommendedDoctors: Message["recommendedDoctors"] = undefined;
      if ((res.severity === "MILD" || res.severity === "SEVERE" || res.severity === "MODERATE") && userCoords) {
        try {
          const type = res.severity === "MODERATE" ? "CLINIC" : "HOSPITAL";
          const limit = res.severity === "MODERATE" ? "3" : "5";
          const params = new URLSearchParams({
            lat: String(userCoords.lat),
            lng: String(userCoords.lng),
            type,
            limit,
          });
          const nearRes = await apiRequest("GET", `${api.careCenters.nearby.path}?${params.toString()}`);
          const nearby = api.careCenters.nearby.responses[200].parse(await nearRes.json());
          suggestionLabel =
            res.severity === "MODERATE"
              ? language === "te"
                ? "సమీప క్లినిక్‌లు"
                : language === "hi"
                  ? "निकटतम क्लिनिक"
                  : "Nearest Clinics"
              : language === "te"
                ? "సమీప ఆసుపత్రులు"
                : language === "hi"
                  ? "निकटतम अस्पताल"
                  : "Nearest Hospitals";
          hospitals = nearby.map((h) => ({
            id: h.id,
            name: h.name,
            address: h.address,
            distanceKm: h.distanceKm,
            lat: h.lat,
            lng: h.lng,
          }));
        } catch {
          hospitals = undefined;
          suggestionLabel = undefined;
        }

        try {
          const docParams = new URLSearchParams({
            symptom: userMsg,
            lat: String(userCoords.lat),
            lng: String(userCoords.lng),
            limit: "5",
          });
          const docRes = await apiRequest("GET", `${api.doctors.nearbyMatch.path}?${docParams.toString()}`);
          const docBody = api.doctors.nearbyMatch.responses[200].parse(await docRes.json());
          recommendedDoctors = docBody.doctors.map((d) => ({
            doctorId: d.doctorId,
            doctorName: d.doctorName,
            specialization: d.specialization,
            experienceYears: d.experienceYears,
            hospitalId: d.hospitalId,
            hospitalName: d.hospitalName,
            hospitalLat: d.hospitalLat,
            hospitalLng: d.hospitalLng,
            distanceKm: d.distanceKm,
          }));
        } catch {
          recommendedDoctors = undefined;
        }
      }
      setMessages((prev) => [
        ...prev,
        { role: "bot", text: res.response, severity: res.severity, suggestionLabel, hospitals, recommendedDoctors },
      ]);
    } catch {
      setMessages((prev) => [...prev, { role: "bot", text: chatText.networkError }]);
    }
  };

  const openHospitalDirections = (lat: number, lng: number) => {
    const destination = `${lat},${lng}`;
    const url = userCoords
      ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(`${userCoords.lat},${userCoords.lng}`)}&destination=${encodeURIComponent(destination)}`
      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
    window.open(url, "_blank");
  };

  const openHospitalActions = (hospital: { id: number; name: string; lat: number; lng: number }) => {
    setSelectedHospital(hospital);
    setPatientName(`${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || "");
    setIsHospitalActionOpen(true);
  };

  const openDoctorBooking = async () => {
    if (!selectedHospital) return;
    try {
      setIsDoctorsLoading(true);
      const params = new URLSearchParams({
        careCenterId: String(selectedHospital.id),
        availableOnly: "true",
      });
      const res = await apiRequest("GET", `${api.doctors.list.path}?${params.toString()}`);
      const doctors = api.doctors.list.responses[200].parse(await res.json());
      setHospitalDoctors(
        doctors.map((d) => ({
          id: d.id,
          name: d.name,
          specialization: d.specialization,
          experienceYears: d.experienceYears,
          isAvailable: d.isAvailable,
        })),
      );
      setIsHospitalActionOpen(false);
      setIsBookingOpen(true);
    } catch {
      toast({
        title: "Failed to load doctors",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsDoctorsLoading(false);
    }
  };

  const handleBookAppointmentWithDoctor = async (doctor: {
    id: number;
    name: string;
    specialization: string;
  }) => {
    if (!selectedHospital) return;
    if (!patientName.trim()) {
      toast({ title: "Patient name required", variant: "destructive" });
      return;
    }
    try {
      setIsBooking(true);
      await apiRequest("POST", api.hospitalAppointments.create.path, {
        careCenterId: selectedHospital.id,
        patientName: patientName.trim(),
        notes: `Preferred doctor: ${doctor.name} (${doctor.specialization}). Symptom: ${lastSymptom || "N/A"}`,
      });
      toast({
        title: "Appointment requested",
        description: `${patientName.trim()} with ${doctor.name} at ${selectedHospital.name}`,
      });
      setIsBookingOpen(false);
      setIsHospitalActionOpen(false);
    } catch {
      toast({
        title: "Booking failed",
        description: "Please login and try again.",
        variant: "destructive",
      });
    } finally {
      setIsBooking(false);
    }
  };

  const getSeverityColor = (sev?: string) => {
    switch (sev) {
      case "SEVERE":
        return "text-red-500 bg-red-500/10 border-red-500/20";
      case "MODERATE":
        return "text-orange-500 bg-orange-500/10 border-orange-500/20";
      case "MILD":
        return "text-green-600 bg-green-500/10 border-green-500/20";
      default:
        return "bg-primary/5 border-primary/10";
    }
  };

  const getSeverityIcon = (sev?: string) => {
    switch (sev) {
      case "SEVERE":
        return <ShieldAlert className="h-4 w-4 text-red-500 mb-1" />;
      case "MODERATE":
        return <AlertTriangle className="h-4 w-4 text-orange-500 mb-1" />;
      case "MILD":
        return <Activity className="h-4 w-4 text-green-600 mb-1" />;
      default:
        return null;
    }
  };

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 left-6 h-14 w-14 rounded-full shadow-xl bg-primary text-primary-foreground hover:bg-primary/90 hover-elevate z-40"
        size="icon"
      >
        <MessageSquare className="h-6 w-6" />
      </Button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            className="fixed bottom-24 left-6 z-50 w-[350px] sm:w-[400px] h-[500px]"
          >
            <Card className="h-full flex flex-col shadow-2xl border-2 border-primary/20 overflow-hidden bg-background/95 backdrop-blur-xl">
              <div className="bg-primary p-4 text-primary-foreground flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <Bot className="h-6 w-6" />
                  <div>
                    <h3 className="font-bold">{chatText.title}</h3>
                    <p className="text-xs text-primary-foreground/70">{chatText.subtitle}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsOpen(false)}
                  className="text-primary-foreground hover:bg-primary-foreground/20 rounded-full"
                >
                  <MessageSquare className="h-5 w-5" />
                </Button>
              </div>

              <div className="bg-destructive/10 p-2 text-xs text-center text-destructive font-medium border-b border-destructive/20">
                {chatText.disclaimer}
              </div>

              <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[80%] rounded-2xl p-3 border ${
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground rounded-tr-sm"
                          : `rounded-tl-sm ${getSeverityColor(msg.severity)}`
                      }`}
                    >
                      {msg.role === "bot" && msg.severity && (
                        <div className="flex items-center gap-1 font-bold text-xs mb-1 uppercase">
                          {getSeverityIcon(msg.severity)} {msg.severity} {chatText.severity}
                        </div>
                      )}
                      <p className="text-sm leading-relaxed">{msg.text}</p>
                      {msg.role === "bot" && msg.hospitals && msg.hospitals.length > 0 && (
                        <div className="mt-3 space-y-1 text-xs">
                          <div className="font-bold uppercase opacity-90">{msg.suggestionLabel || chatText.nearestCenters}</div>
                          {msg.hospitals.map((h, idx) => (
                            <button
                              key={`${h.id}-${idx}`}
                              type="button"
                              onClick={() => openHospitalActions({ id: h.id, name: h.name, lat: h.lat, lng: h.lng })}
                              className="block w-full text-left underline underline-offset-2 hover:opacity-80"
                            >
                              {idx + 1}. <AutoText text={h.name} /> ({h.distanceKm} km)
                            </button>
                          ))}
                          {msg.hospitals.map((h, idx) => (
                            <div key={`addr-${h.id}-${idx}`} className="text-[11px] opacity-80">
                              {chatText.location}: <AutoText text={h.address} />
                            </div>
                          ))}
                        </div>
                      )}
                      {msg.role === "bot" && msg.recommendedDoctors && msg.recommendedDoctors.length > 0 && (
                        <div className="mt-3 space-y-1 text-xs border-t pt-2">
                          <div className="font-bold uppercase opacity-90">{chatText.recommendedDoctors}</div>
                          {msg.recommendedDoctors.map((d, idx) => (
                            <div key={`${d.doctorId}-${idx}`} className="rounded border p-2">
                              <div className="font-semibold"><AutoText text={d.doctorName} /></div>
                              <div className="opacity-80">
                                <AutoText text={d.specialization} /> • {d.experienceYears} {chatText.years} • {d.distanceKm} km
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  openHospitalActions({
                                    id: d.hospitalId,
                                    name: d.hospitalName,
                                    lat: d.hospitalLat,
                                    lng: d.hospitalLng,
                                  })
                                }
                                className="mt-1 underline underline-offset-2 hover:opacity-80"
                              >
                                <AutoText text={d.hospitalName} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      {msg.role === "bot" && msg.severity === "SEVERE" && (
                        <a
                          href="tel:108"
                          className="mt-3 inline-flex items-center rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700"
                        >
                          {chatText.callEmergency}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
                {chatMutation.isPending && (
                  <div className="flex justify-start">
                    <div className="bg-muted p-3 rounded-2xl rounded-tl-sm flex gap-1">
                      <div className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" />
                      <div className="w-2 h-2 bg-primary/40 rounded-full animate-bounce delay-75" />
                      <div className="w-2 h-2 bg-primary/40 rounded-full animate-bounce delay-150" />
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 border-t bg-background">
                <form onSubmit={handleSend} className="flex gap-2">
                  <Input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={chatText.describeSymptoms}
                    className="rounded-full bg-muted/50 border-none focus-visible:ring-primary/20"
                    disabled={chatMutation.isPending}
                  />
                  <Button type="submit" size="icon" disabled={!input.trim() || chatMutation.isPending} className="rounded-full shadow-md">
                    <Send className="h-4 w-4" />
                  </Button>
                </form>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <Dialog open={isHospitalActionOpen} onOpenChange={setIsHospitalActionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedHospital?.name ? <AutoText text={selectedHospital.name} /> : chatText.hospital}</DialogTitle>
            <DialogDescription>{chatText.chooseAction}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                if (selectedHospital) openHospitalDirections(selectedHospital.lat, selectedHospital.lng);
              }}
            >
              {chatText.navigate}
            </Button>
            <Button
              onClick={() => {
                void openDoctorBooking();
              }}
              disabled={isDoctorsLoading}
            >
              {isDoctorsLoading ? chatText.loadingDoctors : chatText.bookAppointment}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isBookingOpen} onOpenChange={setIsBookingOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{chatText.bookAppointment}</DialogTitle>
            <DialogDescription>{selectedHospital?.name ? <AutoText text={selectedHospital.name} /> : chatText.selectedHospital}</DialogDescription>
          </DialogHeader>
          <Input value={patientName} onChange={(e) => setPatientName(e.target.value)} placeholder={chatText.patientName} />
          <div className="max-h-64 overflow-y-auto rounded-md border p-2 space-y-2">
            {hospitalDoctors.length === 0 ? (
              <div className="text-sm text-muted-foreground">{chatText.noDoctors}</div>
            ) : (
              hospitalDoctors.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between gap-2 rounded-md border p-2">
                  <div>
                    <div className="text-sm font-semibold"><AutoText text={doc.name} /></div>
                    <div className="text-xs text-muted-foreground">
                      <AutoText text={doc.specialization} /> • {doc.experienceYears} {chatText.years}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() =>
                      handleBookAppointmentWithDoctor({
                        id: doc.id,
                        name: doc.name,
                        specialization: doc.specialization,
                      })
                    }
                    disabled={isBooking}
                  >
                    {chatText.bookAppointment}
                  </Button>
                </div>
              ))
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsBookingOpen(false)}>
              {chatText.cancel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
