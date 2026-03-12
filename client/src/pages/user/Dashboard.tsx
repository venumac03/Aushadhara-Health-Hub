import { useEffect, useMemo, useRef, useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { EmergencyMode } from "@/components/emergency/EmergencyMode";
import { ChatbotDrawer } from "@/components/chat/ChatbotDrawer";
import { useAuth } from "@/hooks/use-auth";
import { useNearbyMedicineSearch, useMedicineAvailabilityPrediction } from "@/hooks/use-medicines";
import { usePharmacies } from "@/hooks/use-pharmacies";
import { useCareCenters } from "@/hooks/use-care-centers";
import { useReservationHistory, useCreateReservation } from "@/hooks/use-reservations";
import { useEmergencyRequests } from "@/hooks/use-emergency-requests";
import { useCreateOrder } from "@/hooks/use-orders";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Search, MapPin, Package, Clock, ShieldAlert } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";
import { LiveLocationMap } from "@/components/maps/LiveLocationMap";
import { useLanguage } from "@/lib/language";
import { AutoText } from "@/components/i18n/AutoText";

function AvailabilityPrediction({
  medicineId,
  pharmacyId,
}: {
  medicineId: number;
  pharmacyId: number;
}) {
  const { data, isLoading } = useMedicineAvailabilityPrediction({ medicineId, pharmacyId });

  if (isLoading) {
    return <div className="mt-2 text-[11px] text-muted-foreground">Predicting availability...</div>;
  }
  if (!data) return null;

  const levelColor =
    data.level === "HIGH"
      ? "text-green-700 bg-green-500/10"
      : data.level === "MEDIUM"
        ? "text-amber-700 bg-amber-500/10"
        : "text-red-700 bg-red-500/10";

  return (
    <div className={`mt-2 rounded-md px-2 py-1 text-[11px] font-semibold ${levelColor}`}>
      Chance of availability: {data.chancePercent}% ({data.level})
    </div>
  );
}

export default function UserDashboard() {
  const LAST_USER_COORDS_KEY = "aushadhara_last_user_coords";
  const { user } = useAuth();
  const { tt } = useLanguage();
  const [search, setSearch] = useState("");
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const { data: nearbyPharmacies, isLoading: medsLoading } = useNearbyMedicineSearch({
    q: search,
    lat: userCoords?.lat,
    lng: userCoords?.lng,
  });
  const { data: pharmacies } = usePharmacies();
  const { data: hospitals } = useCareCenters({ type: "HOSPITAL" });
  const { data: reservations } = useReservationHistory({ enabled: !!user });
  const { data: emergencyRequests } = useEmergencyRequests();
  const createReservation = useCreateReservation();
  const createOrder = useCreateOrder();
  const { toast } = useToast();
  const approvedPharmaciesCount = (pharmacies ?? []).filter((p) => p.status === "APPROVED").length;
  const reservationHistory = useMemo(
    () =>
      [...(reservations ?? [])].sort(
        (a, b) => Number(new Date(b.createdAt)) - Number(new Date(a.createdAt)),
      ),
    [reservations],
  );
  const sortedMedicineOrder = useMemo(() => {
    const rows: Array<{
      pharmacyName: string;
      medicineName: string;
      price: string;
      distanceKm: number | null;
      pharmacyLat: number;
      pharmacyLng: number;
    }> = [];

    for (const pharmacy of nearbyPharmacies ?? []) {
      for (const med of pharmacy.medicines) {
        rows.push({
          pharmacyName: pharmacy.pharmacyName,
          medicineName: med.medicineName,
          price: med.price,
          distanceKm: pharmacy.distanceKm,
          pharmacyLat: pharmacy.lat,
          pharmacyLng: pharmacy.lng,
        });
      }
    }

    return rows.sort((a, b) => {
      if (a.distanceKm === null && b.distanceKm === null) return a.medicineName.localeCompare(b.medicineName);
      if (a.distanceKm === null) return 1;
      if (b.distanceKm === null) return -1;
      if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
      const priceA = Number(a.price);
      const priceB = Number(b.price);
      if (Number.isFinite(priceA) && Number.isFinite(priceB) && priceA !== priceB) return priceA - priceB;
      return a.medicineName.localeCompare(b.medicineName);
    });
  }, [nearbyPharmacies]);

  const openPharmacyDirections = (pharmacyLat: number, pharmacyLng: number) => {
    const origin = userCoords ? `${userCoords.lat},${userCoords.lng}` : "";
    const destination = `${pharmacyLat},${pharmacyLng}`;
    const url = origin
      ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}`
      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
    window.open(url, "_blank");
  };

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [orderAddressMode, setOrderAddressMode] = useState<"live" | "custom">("live");
  const [customAddress, setCustomAddress] = useState("");
  const [pendingOrder, setPendingOrder] = useState<{
    medicineId: number;
    medicineName: string;
    pharmacyId: number;
  } | null>(null);
  const [scanInfo, setScanInfo] = useState<{
    medicineName: string;
    genericName: string;
    medicineType: string;
    uses: string[];
    dosageGuidance: string;
    sideEffects: string[];
    warnings: string[];
    interactions: string[];
    emergencySymptoms: string[];
    safetyAdvice: string;
    confidence: number;
    source: "LLM" | "DB_FALLBACK";
  } | null>(null);
  const [lastExtractedText, setLastExtractedText] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem(LAST_USER_COORDS_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as { lat: number; lng: number };
        if (Number.isFinite(parsed?.lat) && Number.isFinite(parsed?.lng)) {
          setUserCoords(parsed);
        }
      } catch {
        // ignore stale value
      }
    }

    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported in this browser.");
      void (async () => {
        try {
          const res = await fetch("https://ipapi.co/json/");
          const body = await res.json();
          const lat = Number(body?.latitude);
          const lng = Number(body?.longitude);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            const next = { lat, lng };
            setUserCoords(next);
            localStorage.setItem(LAST_USER_COORDS_KEY, JSON.stringify(next));
            setLocationError("Using approximate location (IP-based).");
          }
        } catch {
          // ignore
        }
      })();
      return;
    }

    const applyCoords = (lat: number, lng: number) => {
      const next = { lat, lng };
      setUserCoords(next);
      localStorage.setItem(LAST_USER_COORDS_KEY, JSON.stringify(next));
      setLocationError(null);
    };

    // Prompt and capture the current position immediately when patient area opens.
    navigator.geolocation.getCurrentPosition(
      (position) => {
        applyCoords(position.coords.latitude, position.coords.longitude);
      },
      async () => {
        // Fallback request with relaxed constraints if high-accuracy lookup fails.
        navigator.geolocation.getCurrentPosition(
          (position) => applyCoords(position.coords.latitude, position.coords.longitude),
          async () => {
            try {
              const res = await fetch("https://ipapi.co/json/");
              const body = await res.json();
              const lat = Number(body?.latitude);
              const lng = Number(body?.longitude);
              if (Number.isFinite(lat) && Number.isFinite(lng)) {
                applyCoords(lat, lng);
                setLocationError("Using approximate location (IP-based).");
                return;
              }
            } catch {
              // ignore
            }
            setLocationError("Location permission denied. Distance sorting may be unavailable.");
          },
          { enableHighAccuracy: false, timeout: 20000, maximumAge: 300000 },
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        applyCoords(position.coords.latitude, position.coords.longitude);
      },
      () => {
        // Keep previous/live cached coordinates if watch fails temporarily.
      },
      { enableHighAccuracy: false, timeout: 20000, maximumAge: 300000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  const handleReserve = async (medicineId: number, pharmacyId: number) => {
    try {
      await createReservation.mutateAsync({
        medicineId,
        pharmacyId,
        quantity: 1, // simplified for MVP
      });
      toast({ title: "Medicine Reserved!", description: "You have 30 minutes to pick it up." });
    } catch (e) {
      toast({ title: "Reservation Failed", variant: "destructive" });
    }
  };

  const openOrderDialog = (medicineId: number, pharmacyId: number, medicineName: string) => {
    setPendingOrder({ medicineId, pharmacyId, medicineName });
    setOrderAddressMode("live");
    setCustomAddress("");
    setOrderDialogOpen(true);
  };

  const handleCreateOrder = async () => {
    if (!pendingOrder) return;
    const usingLive = orderAddressMode === "live";
    const deliveryAddress = usingLive
      ? userCoords
        ? `Lat ${userCoords.lat.toFixed(6)}, Lng ${userCoords.lng.toFixed(6)}`
        : ""
      : customAddress.trim();

    if (!deliveryAddress) {
      toast({ title: "Address required", description: "Choose live location or enter custom address.", variant: "destructive" });
      return;
    }

    try {
      await createOrder.mutateAsync({
        pharmacyId: pendingOrder.pharmacyId,
        deliveryAddress,
        userLat: userCoords ? String(userCoords.lat) : undefined,
        userLng: userCoords ? String(userCoords.lng) : undefined,
        items: [{ medicineId: pendingOrder.medicineId, quantity: 1 }],
      });
      toast({
        title: "Order placed",
        description: `${pendingOrder.medicineName} order sent to pharmacy and delivery flow.`,
      });
      setOrderDialogOpen(false);
      setPendingOrder(null);
    } catch (e) {
      toast({ title: "Order failed", variant: "destructive" });
    }
  };

  const handleImageSelected = async (file: File | null, source: "camera" | "file") => {
    if (!file) return;
    try {
      const reader = new FileReader();
      const base64: string = await new Promise((resolve, reject) => {
        reader.onerror = () => reject(reader.error);
        reader.onload = () => {
          const result = reader.result;
          if (typeof result !== "string") return reject(new Error("Failed to read image"));
          const [, data] = result.split(",");
          resolve(data || "");
        };
        reader.readAsDataURL(file);
      });

      const res = await apiRequest("POST", api.medicines.scan.path, {
        imageBase64: base64,
      });
      const body = api.medicines.scan.responses[200].parse(await res.json());
      setScanInfo(body.scanInfo);
      setLastExtractedText(body.extractedText);

      if (body.query) {
        setSearch(body.query);
        toast({
          title: source === "camera" ? "Medicine strip scanned" : "Prescription image scanned",
          description: `Detected text "${body.query}". Sent to search and sorted medicine results.`,
        });
      } else {
        toast({
          title: "No text found in image",
          description: "Try a clearer image with visible medicine text.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error(error);
      toast({
        title: "Scan failed",
        description: "We couldn’t process the image. Please try again or use text search.",
        variant: "destructive",
      });
    }
  };

  if (!user) return null; // Let app routing or useAuth handle unauthorized

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-display font-bold">{tt("Welcome back, User").replace("User", user.firstName || "User")}</h1>
          <p className="text-muted-foreground mt-1">{tt("Manage your medical supplies and reservations.")}</p>
        </div>

        <section className="mb-8">
          <Card className="overflow-hidden border border-primary/20 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-primary/10 via-cyan-500/10 to-emerald-500/10">
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-primary" />
                {tt("Live Location Tracking")}
              </CardTitle>
              <CardDescription>
                Your GPS is tracked in real time after login, with approved pharmacies around you.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5 space-y-4">
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-blue-500/10 px-3 py-1 font-semibold text-blue-700">You: Live</span>
                <span className="rounded-full bg-green-500/10 px-3 py-1 font-semibold text-green-700">
                  Pharmacies: {approvedPharmaciesCount} approved
                </span>
              </div>
              <LiveLocationMap
                pharmacies={pharmacies ?? []}
                hospitals={hospitals ?? []}
                userCoords={userCoords}
              />
            </CardContent>
          </Card>
        </section>

        <Tabs defaultValue="search" className="space-y-6">
          <TabsList className="bg-card border shadow-sm p-1 rounded-xl">
            <TabsTrigger value="search" className="rounded-lg">{tt("Search Medicines")}</TabsTrigger>
            <TabsTrigger value="reservations" className="rounded-lg">{tt("My Reservations")}</TabsTrigger>
            <TabsTrigger value="requests" className="rounded-lg">{tt("Emergency Requests")}</TabsTrigger>
          </TabsList>

          <TabsContent value="search" className="space-y-6">
            <div className="space-y-3">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground h-5 w-5" />
                <Input 
                  placeholder="Search by medicine name or salt composition..." 
                  className="pl-12 h-14 text-lg rounded-2xl shadow-sm border-2 bg-card focus-visible:ring-primary/20"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) =>
                    handleImageSelected(e.target.files?.[0] ?? null, "camera")
                  }
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleImageSelected(e.target.files?.[0] ?? null, "file")
                  }
                />

                <Button
                  type="button"
                  variant="outline"
                  className="h-10 rounded-xl"
                  onClick={() => cameraInputRef.current?.click()}
                >
                  {tt("Open Camera (Medicine Strip Scanner)")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 rounded-xl"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {tt("Upload Prescription / Gallery")}
                </Button>
              </div>
            </div>

            {scanInfo && (
              <Card className="border-primary/20 bg-primary/5">
                <CardHeader>
                  <CardTitle>Medicine Strip Scanner</CardTitle>
                  <CardDescription>
                    {lastExtractedText
                      ? `OCR detected: "${lastExtractedText}"`
                      : "Medicine details generated from scanned strip image."}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div>
                    <span className="font-semibold">Medicine:</span> {scanInfo.medicineName}
                  </div>
                  <div>
                    <span className="font-semibold">Generic Name:</span> {scanInfo.genericName}
                  </div>
                  <div>
                    <span className="font-semibold">Type:</span> {scanInfo.medicineType}
                  </div>
                  <div>
                    <span className="font-semibold">Dosage Guidance:</span> {scanInfo.dosageGuidance}
                  </div>
                  <div>
                    <span className="font-semibold">Uses:</span> {scanInfo.uses.join(", ") || "-"}
                  </div>
                  <div>
                    <span className="font-semibold">Side Effects:</span> {scanInfo.sideEffects.join(", ") || "-"}
                  </div>
                  <div>
                    <span className="font-semibold">Warnings:</span> {scanInfo.warnings.join(", ") || "-"}
                  </div>
                  <div>
                    <span className="font-semibold">Interactions:</span> {scanInfo.interactions.join(", ") || "-"}
                  </div>
                  <div>
                    <span className="font-semibold">Emergency Symptoms:</span>{" "}
                    {scanInfo.emergencySymptoms.join(", ") || "-"}
                  </div>
                  <div>
                    <span className="font-semibold">Safety Advice:</span> {scanInfo.safetyAdvice}
                  </div>
                  <div className="text-muted-foreground">
                    Confidence: {(scanInfo.confidence * 100).toFixed(0)}% • Source: {scanInfo.source}
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {search.trim().length === 0 ? (
                <div className="col-span-full py-12 text-center text-muted-foreground font-medium">
                  Enter a medicine name to find nearest pharmacies.
                </div>
              ) : medsLoading ? (
                <div className="col-span-full py-20 text-center text-muted-foreground animate-pulse">Loading...</div>
              ) : nearbyPharmacies?.length === 0 ? (
                <div className="col-span-full py-20 text-center">
                  <Package className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                  <p className="text-lg text-muted-foreground font-medium">No matching pharmacies found</p>
                </div>
              ) : (
                nearbyPharmacies?.map((pharmacy) => (
                  <Card
                    key={pharmacy.pharmacyId}
                    className="overflow-hidden hover:shadow-lg transition-all border-border/60 hover:border-primary/30"
                  >
                    <CardHeader className="bg-muted/30 pb-4 border-b">
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-xl"><AutoText text={pharmacy.pharmacyName} /></CardTitle>
                          <CardDescription className="mt-1 font-medium"><AutoText text={pharmacy.address} /></CardDescription>
                        </div>
                        {pharmacy.distanceKm !== null ? (
                          <div className="bg-primary/10 text-primary font-bold px-3 py-1 rounded-lg text-sm">
                            {pharmacy.distanceKm} km
                          </div>
                        ) : null}
                      </div>
                    </CardHeader>
                    <CardContent className="pt-4 space-y-3">
                      <div className="text-sm text-muted-foreground">Phone: {pharmacy.contactNumber}</div>
                      <div className="space-y-2">
                        {pharmacy.medicines.map((med) => (
                          <div key={med.medicineId} className="rounded-xl border p-3">
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <div className="font-semibold"><AutoText text={med.medicineName} /></div>
                                <div className="text-xs text-muted-foreground">{med.stock} in stock</div>
                              </div>
                              <div className="text-right">
                                <div className="font-bold text-primary">₹{med.price}</div>
                                <Button
                                  size="sm"
                                  className="mt-2"
                                  onClick={() => handleReserve(med.medicineId, pharmacy.pharmacyId)}
                                  disabled={med.stock <= 0 || createReservation.isPending}
                                >
                                  {tt("Reserve")}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="mt-2"
                                  onClick={() => openOrderDialog(med.medicineId, pharmacy.pharmacyId, med.medicineName)}
                                  disabled={med.stock <= 0 || createOrder.isPending}
                                >
                                  {tt("Order")}
                                </Button>
                                <AvailabilityPrediction
                                  medicineId={med.medicineId}
                                  pharmacyId={pharmacy.pharmacyId}
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
            {sortedMedicineOrder.length > 0 && (
              <Card className="border-border/60 shadow-md rounded-2xl overflow-hidden">
                <CardHeader>
                  <CardTitle>Sorted Medicine Order</CardTitle>
                  <CardDescription>Nearest pharmacy first, then lowest price, then medicine name.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {sortedMedicineOrder.slice(0, 20).map((row, idx) => (
                    <div key={`${row.pharmacyName}-${row.medicineName}-${idx}`} className="rounded-lg border p-3 text-sm">
                      <span className="font-bold mr-2">#{idx + 1}</span>
                      <span className="font-semibold"><AutoText text={row.medicineName} /></span>
                      <span className="text-muted-foreground"> at </span>
                      <button
                        type="button"
                        onClick={() => openPharmacyDirections(row.pharmacyLat, row.pharmacyLng)}
                        className="font-semibold text-primary underline underline-offset-2 hover:text-primary/80"
                      >
                        <AutoText text={row.pharmacyName} />
                      </button>
                      <span className="ml-2 font-medium text-primary">₹{row.price}</span>
                      {row.distanceKm !== null ? (
                        <span className="ml-2 text-muted-foreground">({row.distanceKm} km)</span>
                      ) : null}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
            {locationError ? (
              <div className="text-sm text-amber-700 bg-amber-100 border border-amber-200 rounded-xl p-3">
                {locationError}
              </div>
            ) : null}
          </TabsContent>

          <TabsContent value="reservations">
            <Card className="border-border/60 shadow-md rounded-2xl overflow-hidden">
              <div className="divide-y">
                {reservationHistory.map(res => (
                  <div key={res.id} className="p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:bg-muted/20 transition-colors">
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-primary/10 rounded-xl">
                        <Clock className="h-6 w-6 text-primary" />
                      </div>
                      <div>
                        <h4 className="font-bold text-lg"><AutoText text={res.medicineName} /></h4>
                        <p className="text-muted-foreground text-sm flex items-center gap-2 mt-1">
                          Pharmacy: <AutoText text={res.pharmacyName} />
                        </p>
                        <p className="text-muted-foreground text-sm flex items-center gap-2 mt-1">
                          Reserved: {new Date(res.createdAt).toLocaleString()}
                        </p>
                        <p className="text-muted-foreground text-sm flex items-center gap-2 mt-1">
                          Quantity: {res.quantity}
                        </p>
                        <p className="text-muted-foreground text-sm flex items-center gap-2 mt-1">
                          Expires: {new Date(res.expiresAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <span className={`px-4 py-1.5 rounded-full text-sm font-bold w-full sm:w-auto text-center ${
                        res.status === 'RESERVED'
                          ? 'bg-yellow-500/10 text-yellow-600'
                          : res.status === 'CONFIRMED'
                            ? 'bg-green-500/10 text-green-700'
                            : res.status === 'CANCELLED'
                              ? 'bg-red-500/10 text-red-700'
                              : 'bg-muted text-muted-foreground'
                      }`}>
                        {res.status}
                      </span>
                    </div>
                  </div>
                ))}
                {reservationHistory.length === 0 && (
                  <div className="p-12 text-center text-muted-foreground font-medium">No reservation history found.</div>
                )}
              </div>
            </Card>
          </TabsContent>
          
          <TabsContent value="requests">
             <Card className="border-border/60 shadow-md rounded-2xl overflow-hidden border-t-4 border-t-destructive">
              <div className="divide-y">
                {emergencyRequests?.map(req => (
                  <div key={req.id} className="p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:bg-muted/20 transition-colors">
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-red-500/10 rounded-xl">
                        <ShieldAlert className="h-6 w-6 text-red-500" />
                      </div>
                      <div>
                        <h4 className="font-bold text-lg text-destructive">Emergency Request #{req.id}</h4>
                        <p className="text-muted-foreground text-sm mt-1">
                          Placed at: {new Date(req.createdAt!).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div>
                      <span className="px-4 py-1.5 rounded-full text-sm font-bold bg-zinc-900 text-white">
                        {req.status}
                      </span>
                    </div>
                  </div>
                ))}
                {(!emergencyRequests || emergencyRequests.length === 0) && (
                  <div className="p-12 text-center text-muted-foreground font-medium">No emergency requests found.</div>
                )}
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <EmergencyMode />
      <ChatbotDrawer />
      <Dialog open={orderDialogOpen} onOpenChange={setOrderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delivery Address Portal</DialogTitle>
            <DialogDescription>
              Choose address option for medicine order delivery.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="order-address-mode"
                checked={orderAddressMode === "live"}
                onChange={() => setOrderAddressMode("live")}
              />
              Your Location
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="order-address-mode"
                checked={orderAddressMode === "custom"}
                onChange={() => setOrderAddressMode("custom")}
              />
              Custom Location
            </label>
            {orderAddressMode === "live" ? (
              <div className="text-sm text-muted-foreground">
                {userCoords
                  ? `Using live location: ${userCoords.lat.toFixed(6)}, ${userCoords.lng.toFixed(6)}`
                  : "Live location unavailable. Select custom location."}
              </div>
            ) : (
              <Input
                placeholder="Enter full delivery address"
                value={customAddress}
                onChange={(e) => setCustomAddress(e.target.value)}
              />
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOrderDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateOrder} disabled={createOrder.isPending}>
              {createOrder.isPending ? "Placing..." : "Place Order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
