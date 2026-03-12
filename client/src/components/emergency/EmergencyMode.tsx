import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Siren, X, Plus, LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMedicines } from "@/hooks/use-medicines";
import { usePharmacies } from "@/hooks/use-pharmacies";
import { useCreateEmergencyRequest } from "@/hooks/use-emergency-requests";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { AutoText } from "@/components/i18n/AutoText";

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return 6371 * c;
}

export function EmergencyMode() {
  const [isOpen, setIsOpen] = useState(false);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const { data: emergencyMeds, isLoading } = useMedicines({ isEmergency: true });
  const { data: pharmacies } = usePharmacies();
  const createRequest = useCreateEmergencyRequest();
  const { user } = useAuth();
  const { toast } = useToast();

  const nearbyEmergency = useMemo(() => {
    if (!location || !pharmacies || !emergencyMeds) return [];

    const openPharmacies = pharmacies.filter((p) => p.status === "APPROVED" && p.isOpen);
    const pharmacyMap = new Map(openPharmacies.map((p) => [p.id, p]));

    const grouped = new Map<
      number,
      {
        pharmacyId: number;
        pharmacyName: string;
        address: string;
        distanceKm: number;
        medicines: typeof emergencyMeds;
      }
    >();

    for (const med of emergencyMeds) {
      const pharmacy = pharmacyMap.get(med.pharmacyId);
      if (!pharmacy) continue;

      const lat = Number(pharmacy.lat);
      const lng = Number(pharmacy.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const dist = Number(distanceKm(location.lat, location.lng, lat, lng).toFixed(2));
      if (!grouped.has(pharmacy.id)) {
        grouped.set(pharmacy.id, {
          pharmacyId: pharmacy.id,
          pharmacyName: pharmacy.storeName,
          address: pharmacy.address,
          distanceKm: dist,
          medicines: [],
        });
      }
      grouped.get(pharmacy.id)!.medicines.push(med);
    }

    return Array.from(grouped.values()).sort((a, b) => a.distanceKm - b.distanceKm);
  }, [location, pharmacies, emergencyMeds]);

  useEffect(() => {
    if (isOpen) {
      document.body.classList.add("emergency-mode");
      // Pre-fetch location
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          (err) => console.error(err)
        );
      }
    } else {
      document.body.classList.remove("emergency-mode");
    }
    return () => document.body.classList.remove("emergency-mode");
  }, [isOpen]);

  const handleEmergencyOrder = async (medicineId: number, pharmacyId: number, medicineName: string) => {
    if (!user) {
      toast({ title: "Please login first", variant: "destructive" });
      return;
    }
    if (!location) {
      toast({ title: "Location required", description: "Please allow location access to order.", variant: "destructive" });
      return;
    }
    
    try {
      const response = await createRequest.mutateAsync({
        medicineId,
        pharmacyId,
        medicineName,
        quantity: 1,
        deliveryAddress: "GPS Location",
        userLat: String(location.lat),
        userLng: String(location.lng),
      });

      const dispatchMessage =
        typeof (response as any)?.dispatchMessage === "string"
          ? (response as any).dispatchMessage
          : `the medicine name is ${medicineName}. dispatched`;
      const pharmacyNotificationMessage =
        typeof (response as any)?.pharmacyNotificationMessage === "string"
          ? (response as any).pharmacyNotificationMessage
          : "Pharmacist notified for emergency delivery.";

      toast({ 
        title: dispatchMessage,
        description: pharmacyNotificationMessage,
        className: "bg-red-600 text-white border-none"
      });
      setIsOpen(false);
    } catch (e) {
      toast({ title: "Failed to dispatch", variant: "destructive" });
    }
  };

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 h-16 w-16 rounded-full shadow-2xl shadow-red-500/50 bg-red-600 hover:bg-red-700 text-white hover-elevate z-40 border-4 border-white/20"
        size="icon"
      >
        <Siren className="h-8 w-8 animate-pulse" />
      </Button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            className="fixed inset-0 z-[100] bg-black text-yellow-400 p-6 sm:p-10 overflow-y-auto"
          >
            <div className="max-w-4xl mx-auto">
              <div className="flex justify-between items-center border-b-4 border-red-600 pb-6 mb-8">
                <div className="flex items-center gap-4">
                  <div className="p-4 bg-red-600 rounded-full animate-pulse">
                    <Siren className="h-10 w-10 text-white" />
                  </div>
                  <div>
                    <h1 className="text-4xl sm:text-6xl font-black text-red-500 uppercase tracking-tighter">EMERGENCY MODE</h1>
                    <p className="text-xl sm:text-2xl font-bold mt-2">1-CLICK DOORSTEP DELIVERY</p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)} className="h-16 w-16 text-yellow-400 hover:bg-white/10 hover:text-white rounded-full">
                  <X className="h-10 w-10" />
                </Button>
              </div>

              {location ? (
                <div className="mb-8 rounded-2xl border-2 border-yellow-500/40 bg-zinc-900 p-4">
                  <p className="text-lg font-bold text-yellow-300">Live Location</p>
                  <p className="text-sm text-yellow-100 mt-1">
                    Latitude: {location.lat.toFixed(6)} | Longitude: {location.lng.toFixed(6)}
                  </p>
                </div>
              ) : null}

              {!location && (
                <div className="bg-red-950/50 border-2 border-red-500 p-6 rounded-2xl mb-8 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <LocateFixed className="h-8 w-8 text-red-500" />
                    <div>
                      <h3 className="text-2xl font-bold text-white">Location Access Required</h3>
                      <p className="text-gray-400 text-lg">We need your location to dispatch life-saving medicine.</p>
                    </div>
                  </div>
                  <Button 
                    className="bg-yellow-500 text-black hover:bg-yellow-400 text-xl px-8 py-6 h-auto font-bold"
                    onClick={() => {
                      navigator.geolocation.getCurrentPosition(
                        (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude })
                      );
                    }}
                  >
                    ALLOW LOCATION
                  </Button>
                </div>
              )}

              {isLoading ? (
                <div className="text-center py-20 text-3xl font-bold animate-pulse">FINDING NEARBY STOCK...</div>
              ) : (
                <div className="space-y-6">
                  {nearbyEmergency.map((entry) => (
                    <div key={entry.pharmacyId} className="bg-zinc-900 border-2 border-zinc-800 p-6 rounded-3xl">
                      <div className="mb-4 flex items-center justify-between gap-4">
                        <div>
                          <h3 className="text-2xl font-black text-white"><AutoText text={entry.pharmacyName} /></h3>
                          <p className="text-sm text-gray-400"><AutoText text={entry.address} /></p>
                        </div>
                        <span className="text-yellow-300 font-bold text-lg">{entry.distanceKm} km</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {entry.medicines.map((med) => (
                          <motion.div
                            whileHover={{ scale: 1.02 }}
                            key={med.id}
                            className="bg-black/30 border border-zinc-700 p-4 rounded-2xl hover:border-red-500 transition-colors"
                          >
                            <h4 className="text-xl font-black text-white mb-1"><AutoText text={med.name} /></h4>
                            <p className="text-sm text-gray-400 mb-4"><AutoText text={med.saltComposition} /></p>

                            <div className="flex items-end justify-between">
                              <div>
                                <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">Price</p>
                                <p className="text-2xl font-black text-green-400">₹{med.price}</p>
                              </div>
                              <Button
                                onClick={() => handleEmergencyOrder(med.id, entry.pharmacyId, med.name)}
                                disabled={!location || createRequest.isPending}
                                className="bg-red-600 hover:bg-red-500 text-white font-black h-auto py-3 px-4 rounded-xl disabled:opacity-50 disabled:bg-zinc-800"
                              >
                                <Plus className="mr-2 h-5 w-5" />
                                DISPATCH
                              </Button>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  ))}
                  {nearbyEmergency.length === 0 && (
                    <div className="text-center py-20">
                      <p className="text-3xl font-bold text-gray-500">
                        NO OPEN PHARMACIES WITH EMERGENCY MEDICINES NEAR YOUR LOCATION
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
