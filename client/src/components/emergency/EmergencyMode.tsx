import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Siren, X, Plus, LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMedicines } from "@/hooks/use-medicines";
import { useCreateEmergencyRequest } from "@/hooks/use-emergency-requests";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";

export function EmergencyMode() {
  const [isOpen, setIsOpen] = useState(false);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const { data: emergencyMeds, isLoading } = useMedicines({ isEmergency: true });
  const createRequest = useCreateEmergencyRequest();
  const { user } = useAuth();
  const { toast } = useToast();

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

  const handleEmergencyOrder = async (medicineId: number, pharmacyId: number) => {
    if (!user) {
      toast({ title: "Please login first", variant: "destructive" });
      return;
    }
    if (!location) {
      toast({ title: "Location required", description: "Please allow location access to order.", variant: "destructive" });
      return;
    }
    
    try {
      await createRequest.mutateAsync({
        userId: user.id,
        medicineId,
        pharmacyId,
        quantity: 1,
        userLat: location.lat,
        userLng: location.lng
      });
      toast({ 
        title: "EMERGENCY REQUEST SENT", 
        description: "A nearby delivery partner is being assigned immediately.",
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {emergencyMeds?.map((med) => (
                    <motion.div 
                      whileHover={{ scale: 1.02 }}
                      key={med.id} 
                      className="bg-zinc-900 border-2 border-zinc-800 p-6 rounded-3xl hover:border-red-500 transition-colors"
                    >
                      <h3 className="text-3xl font-black text-white mb-2">{med.name}</h3>
                      <p className="text-xl text-gray-400 mb-6">{med.saltComposition}</p>
                      
                      <div className="flex items-end justify-between">
                        <div>
                          <p className="text-sm text-gray-500 font-bold uppercase tracking-widest">Price</p>
                          <p className="text-3xl font-black text-green-400">₹{med.price}</p>
                        </div>
                        <Button 
                          onClick={() => handleEmergencyOrder(med.id, med.pharmacyId)}
                          disabled={!location || createRequest.isPending}
                          className="bg-red-600 hover:bg-red-500 text-white font-black text-2xl h-auto py-4 px-8 rounded-xl disabled:opacity-50 disabled:bg-zinc-800"
                        >
                          <Plus className="mr-2 h-8 w-8" />
                          DISPATCH NOW
                        </Button>
                      </div>
                    </motion.div>
                  ))}
                  {emergencyMeds?.length === 0 && (
                    <div className="col-span-full text-center py-20">
                      <p className="text-3xl font-bold text-gray-500">NO EMERGENCY MEDICINES AVAILABLE NEARBY</p>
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
