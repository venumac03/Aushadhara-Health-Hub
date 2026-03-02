import { Navbar } from "@/components/layout/Navbar";
import { useAuth } from "@/hooks/use-auth";
import { useDeliveryPartners, useCreateDeliveryPartner, useToggleDeliveryPartnerOnline } from "@/hooks/use-delivery-partners";
import { useEmergencyRequests, useUpdateEmergencyRequestStatus } from "@/hooks/use-emergency-requests";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Bike, Navigation, MapPin, PowerOff, ShieldAlert } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function DeliveryDashboard() {
  const { user } = useAuth();
  const { data: partners } = useDeliveryPartners();
  const createPartner = useCreateDeliveryPartner();
  const toggleOnline = useToggleDeliveryPartnerOnline();
  const { toast } = useToast();

  const myProfile = partners?.find(p => p.userId === user?.id);
  
  // Deliveries see ACCEPTED (by pharmacy) or PICKED_UP (by them)
  const { data: requests } = useEmergencyRequests();
  const updateReq = useUpdateEmergencyRequestStatus();

  const handleApply = async () => {
    try {
      await createPartner.mutateAsync({ userId: user!.id });
      toast({ title: "Application Submitted" });
    } catch (e) {
      toast({ title: "Error", variant: "destructive" });
    }
  };

  if (!myProfile) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-md mx-auto px-4 py-20 text-center">
          <div className="w-24 h-24 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-6">
            <Bike className="w-12 h-12" />
          </div>
          <h2 className="text-3xl font-bold mb-4">Deliver Lifesaving Meds</h2>
          <p className="text-muted-foreground mb-8">Join the Aushadhara rapid-response delivery fleet. Help those in critical need.</p>
          <Button size="lg" onClick={handleApply} disabled={createPartner.isPending} className="w-full h-14 text-lg hover-elevate">
            Apply as Delivery Partner
          </Button>
        </div>
      </div>
    );
  }

  if (myProfile.status === "PENDING") {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-md mx-auto px-4 py-20 text-center">
          <div className="w-24 h-24 bg-yellow-500/10 text-yellow-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <Bike className="w-12 h-12" />
          </div>
          <h2 className="text-3xl font-bold mb-2">Application Pending</h2>
          <p className="text-muted-foreground text-lg">Admin is reviewing your application.</p>
        </div>
      </div>
    );
  }

  const handleToggleDuty = () => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        toggleOnline.mutate({ 
          id: myProfile.id, 
          isOnline: !myProfile.isOnline,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        });
      },
      () => {
        toast({ title: "Location required to go on duty", variant: "destructive" });
      }
    );
  };

  const openMaps = (lat: number, lng: number) => {
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, '_blank');
  };

  const activeDeliveries = requests?.filter(r => r.status === 'ACCEPTED' || r.status === 'PICKED_UP') || [];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-6 bg-card p-6 rounded-3xl border shadow-lg mb-8">
          <div className="flex items-center gap-4">
            <div className={`p-4 rounded-full ${myProfile.isOnline ? 'bg-green-500/20 text-green-600' : 'bg-muted text-muted-foreground'}`}>
              <Bike className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">Rider Dashboard</h2>
              <p className="text-muted-foreground font-medium">
                Status: <span className={myProfile.isOnline ? 'text-green-600' : ''}>{myProfile.isOnline ? 'ON DUTY' : 'OFF DUTY'}</span>
              </p>
            </div>
          </div>
          <Button 
            size="lg" 
            onClick={handleToggleDuty} 
            disabled={toggleOnline.isPending}
            variant={myProfile.isOnline ? "destructive" : "default"}
            className="h-14 px-8 rounded-2xl font-bold w-full sm:w-auto hover-elevate shadow-md"
          >
            <PowerOff className="mr-2 h-5 w-5" />
            {myProfile.isOnline ? "GO OFF DUTY" : "GO ON DUTY"}
          </Button>
        </div>

        {myProfile.isOnline ? (
          <div className="space-y-6">
            <h3 className="text-xl font-bold flex items-center gap-2">
              <ShieldAlert className="text-red-500 h-6 w-6" /> Live SOS Dispatches
            </h3>
            
            {activeDeliveries.map(req => (
              <Card key={req.id} className="border-2 border-red-500 shadow-lg overflow-hidden relative">
                <div className="absolute top-0 left-0 w-full h-1 bg-red-500 animate-pulse"></div>
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row justify-between gap-6">
                    <div>
                      <div className="inline-block px-3 py-1 bg-red-100 text-red-700 font-bold text-xs rounded-full mb-3 tracking-widest uppercase border border-red-200">
                        {req.status}
                      </div>
                      <h4 className="text-2xl font-black">Req #{req.id}</h4>
                      <p className="text-muted-foreground mt-2 flex items-center gap-2">
                        <MapPin className="h-4 w-4" /> Drop Lat: {req.userLat.toString().substring(0,6)}, Lng: {req.userLng.toString().substring(0,6)}
                      </p>
                    </div>
                    
                    <div className="flex flex-col gap-3 min-w-[200px]">
                      <Button 
                        variant="secondary" 
                        onClick={() => openMaps(Number(req.userLat), Number(req.userLng))}
                        className="w-full h-12 hover-elevate"
                      >
                        <Navigation className="mr-2 h-4 w-4" /> Navigate
                      </Button>
                      
                      {req.status === 'ACCEPTED' && (
                        <Button 
                          className="w-full h-12 bg-primary hover:bg-primary/90 hover-elevate"
                          onClick={() => updateReq.mutate({ id: req.id, status: 'PICKED_UP' })}
                          disabled={updateReq.isPending}
                        >
                          Mark Picked Up
                        </Button>
                      )}
                      
                      {req.status === 'PICKED_UP' && (
                        <Button 
                          className="w-full h-12 bg-green-600 hover:bg-green-700 hover-elevate shadow-md shadow-green-600/20"
                          onClick={() => updateReq.mutate({ id: req.id, status: 'DELIVERED' })}
                          disabled={updateReq.isPending}
                        >
                          Complete Delivery
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
            {activeDeliveries.length === 0 && (
              <div className="text-center py-20 bg-muted/30 rounded-3xl border border-dashed">
                <Navigation className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                <p className="text-muted-foreground font-medium text-lg">Searching for nearby SOS requests...</p>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-32 bg-muted/20 rounded-3xl border border-dashed">
            <p className="text-muted-foreground text-xl">Go on duty to receive delivery requests.</p>
          </div>
        )}
      </div>
    </div>
  );
}
