import { Navbar } from "@/components/layout/Navbar";
import { useAuth } from "@/hooks/use-auth";
import { useDeliveryPartners, useCreateDeliveryPartner, useToggleDeliveryPartnerOnline } from "@/hooks/use-delivery-partners";
import { useEmergencyRequests, useUpdateEmergencyRequestStatus } from "@/hooks/use-emergency-requests";
import { useOrders, useUpdateOrderStatus } from "@/hooks/use-orders";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Bike, Navigation, MapPin, PowerOff, ShieldAlert } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { useMemo, useState } from "react";
import { useLanguage } from "@/lib/language";
import { AutoText } from "@/components/i18n/AutoText";

export default function DeliveryDashboard() {
  const { user } = useAuth();
  const { tt } = useLanguage();
  const { data: partners } = useDeliveryPartners();
  const createPartner = useCreateDeliveryPartner();
  const toggleOnline = useToggleDeliveryPartnerOnline();
  const { toast } = useToast();

  const myProfile = partners?.find(p => p.userId === user?.id);

  const defaultFullName = useMemo(() => {
    return [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "";
  }, [user?.firstName, user?.lastName]);

  const [fullName, setFullName] = useState(defaultFullName);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [vehicleType, setVehicleType] = useState("Bike");
  const [vehicleNumber, setVehicleNumber] = useState("");
  
  // Deliveries see ACCEPTED (by pharmacy) or PICKED_UP (by them)
  const { data: requests } = useEmergencyRequests(
    { deliveryPartnerId: myProfile?.id, limit: 120 },
    { enabled: !!myProfile, refetchInterval: 5000 },
  );
  const { data: pendingRequests } = useEmergencyRequests(
    { status: "PENDING", limit: 120 },
    { enabled: !!myProfile && !!myProfile.isOnline, refetchInterval: 5000 },
  );
  const updateReq = useUpdateEmergencyRequestStatus();
  const updateOrderStatus = useUpdateOrderStatus();
  const { data: orderDeliveries } = useOrders(
    { deliveryPartnerId: myProfile?.id, limit: 120 },
    { enabled: !!myProfile, refetchInterval: 5000 },
  );

  const handleApply = async (e?: React.FormEvent) => {
    e?.preventDefault();
    try {
      if (!user) {
        toast({ title: "Please sign in first", variant: "destructive" });
        return;
      }

      if (!fullName.trim() || !phoneNumber.trim() || !vehicleType.trim() || !vehicleNumber.trim()) {
        toast({ title: "Missing details", description: "Please fill all fields.", variant: "destructive" });
        return;
      }

      await createPartner.mutateAsync({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        vehicleType: vehicleType.trim(),
        vehicleNumber: vehicleNumber.trim(),
      });
      toast({ title: "Application Submitted" });
    } catch (e) {
      toast({ title: "Error", variant: "destructive" });
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-md mx-auto px-4 py-20 text-center">
          <div className="w-24 h-24 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-6">
            <Bike className="w-12 h-12" />
          </div>
          <h2 className="text-3xl font-bold mb-4">{tt("Delivery Partner Area")}</h2>
          <p className="text-muted-foreground mb-8">
            Please sign in to access your rider dashboard.
          </p>
          <Button size="lg" asChild className="w-full h-14 text-lg hover-elevate">
            <Link href="/login">{tt("Sign In")}</Link>
          </Button>
        </div>
      </div>
    );
  }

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
          <Card className="text-left border-border/60 shadow-md">
            <CardHeader>
              <CardTitle className="text-xl">{tt("Apply as Delivery Partner")}</CardTitle>
              <CardDescription>Fill your details to create your rider profile.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={handleApply}>
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full name</Label>
                  <Input
                    id="fullName"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="h-11"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phoneNumber">Phone number</Label>
                  <Input
                    id="phoneNumber"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="h-11"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="vehicleType">Vehicle type</Label>
                    <Input
                      id="vehicleType"
                      value={vehicleType}
                      onChange={(e) => setVehicleType(e.target.value)}
                      placeholder="Bike / Scooter / Car"
                      className="h-11"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="vehicleNumber">Vehicle number</Label>
                    <Input
                      id="vehicleNumber"
                      value={vehicleNumber}
                      onChange={(e) => setVehicleNumber(e.target.value)}
                      placeholder="AP01AB1234"
                      className="h-11"
                      required
                    />
                  </div>
                </div>
                <Button
                  size="lg"
                  type="submit"
                  disabled={createPartner.isPending}
                  className="w-full h-12 text-lg hover-elevate"
                >
                  {createPartner.isPending ? "Submitting…" : tt("Apply")}
                </Button>
              </form>
            </CardContent>
          </Card>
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
          <h2 className="text-3xl font-bold mb-2">{tt("Application Pending")}</h2>
          <p className="text-muted-foreground text-lg">
            Your profile is created. This requires admin approval before you can go on duty.
          </p>
        </div>
      </div>
    );
  }

  const getCurrentPosition = (): Promise<GeolocationPosition> =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported in this browser."));
        return;
      }
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 5000,
      });
    });

  const handleToggleDuty = async () => {
    try {
      const nextIsOnline = !myProfile.isOnline;

      // Going OFF duty should work immediately even without location.
      if (!nextIsOnline) {
        await toggleOnline.mutateAsync({ id: myProfile.id, isOnline: false });
        toast({ title: "You are now OFF DUTY" });
        return;
      }

      // Going ON duty: try to attach live coordinates; fallback if GPS fails.
      try {
        const pos = await getCurrentPosition();
        await toggleOnline.mutateAsync({
          id: myProfile.id,
          isOnline: true,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        toast({ title: "You are now ON DUTY", description: "Live location shared successfully." });
      } catch {
        await toggleOnline.mutateAsync({ id: myProfile.id, isOnline: true });
        toast({
          title: "You are now ON DUTY",
          description: "Location was unavailable. You can still receive dispatches.",
        });
      }
    } catch {
      toast({ title: "Failed to update duty status", variant: "destructive" });
    }
  };

  const openMaps = (lat: number, lng: number) => {
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, '_blank');
  };

  const activeDeliveries =
    requests?.filter(
      (r) =>
        r.deliveryPartnerId === myProfile?.id &&
        (r.status === "ACCEPTED" || r.status === "PICKED_UP"),
    ) || [];
  const assignedPendingDeliveries =
    requests?.filter((r) => r.deliveryPartnerId === myProfile?.id && r.status === "PENDING") || [];

  const availableDispatches =
    pendingRequests?.filter((r) => r.deliveryPartnerId == null && r.status === "PENDING") || [];
  const activeMedicineOrders =
    orderDeliveries?.filter((o) => o.orderStatus === "OUT_FOR_DELIVERY" || o.orderStatus === "CONFIRMED") || [];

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
              <h2 className="text-2xl font-bold">{tt("Rider Dashboard")}</h2>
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
            {myProfile.isOnline ? tt("GO OFF DUTY") : tt("GO ON DUTY")}
          </Button>
        </div>

        {myProfile.isOnline ? (
          <div className="space-y-6">
            <h3 className="text-xl font-bold flex items-center gap-2">
              <ShieldAlert className="text-blue-500 h-6 w-6" /> {tt("Assigned To You")}
            </h3>

            {assignedPendingDeliveries.map((req) => (
              <Card key={`assigned-${req.id}`} className="border-2 border-blue-400 shadow-md overflow-hidden relative">
                <div className="absolute top-0 left-0 w-full h-1 bg-blue-400 animate-pulse"></div>
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row justify-between gap-6">
                    <div>
                      <div className="inline-block px-3 py-1 bg-blue-100 text-blue-700 font-bold text-xs rounded-full mb-3 tracking-widest uppercase border border-blue-200">
                        ASSIGNED
                      </div>
                      <h4 className="text-2xl font-black">Req #{req.id}</h4>
                      <p className="text-muted-foreground mt-2">
                        Medicine: <span className="font-semibold text-foreground"><AutoText text={(req as any).medicineName || "N/A"} /></span>
                      </p>
                      <p className="text-muted-foreground mt-1">
                        Pharmacy: <span className="font-semibold text-foreground"><AutoText text={(req as any).pharmacyName || "N/A"} /></span>
                      </p>
                    </div>
                    <div className="flex flex-col gap-3 min-w-[220px]">
                      <Button
                        className="w-full h-12 bg-blue-600 hover:bg-blue-700 hover-elevate"
                        onClick={() =>
                          updateReq.mutate({
                            id: req.id,
                            status: "ACCEPTED",
                            deliveryPartnerId: myProfile.id,
                          })
                        }
                        disabled={updateReq.isPending}
                      >
                        Accept Assigned Dispatch
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}

            <h3 className="text-xl font-bold flex items-center gap-2">
              <ShieldAlert className="text-orange-500 h-6 w-6" /> Available Emergency Requests
            </h3>

            {availableDispatches.map((req) => (
              <Card key={`pending-${req.id}`} className="border-2 border-orange-400 shadow-md overflow-hidden relative">
                <div className="absolute top-0 left-0 w-full h-1 bg-orange-400 animate-pulse"></div>
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row justify-between gap-6">
                    <div>
                      <div className="inline-block px-3 py-1 bg-orange-100 text-orange-700 font-bold text-xs rounded-full mb-3 tracking-widest uppercase border border-orange-200">
                        PENDING
                      </div>
                      <h4 className="text-2xl font-black">Req #{req.id}</h4>
                      <p className="text-muted-foreground mt-2">
                        Medicine: <span className="font-semibold text-foreground"><AutoText text={(req as any).medicineName || "N/A"} /></span>
                      </p>
                      <p className="text-muted-foreground mt-1">
                        Pharmacy: <span className="font-semibold text-foreground"><AutoText text={(req as any).pharmacyName || "N/A"} /></span>
                      </p>
                    </div>
                    <div className="flex flex-col gap-3 min-w-[220px]">
                      <Button
                        className="w-full h-12 bg-orange-600 hover:bg-orange-700 hover-elevate"
                        onClick={() =>
                          updateReq.mutate({
                            id: req.id,
                            status: "ACCEPTED",
                            deliveryPartnerId: myProfile.id,
                          })
                        }
                        disabled={updateReq.isPending}
                      >
                        Accept Dispatch
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}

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
                      <p className="text-muted-foreground mt-2">
                        Medicine: <span className="font-semibold text-foreground"><AutoText text={(req as any).medicineName || "N/A"} /></span>
                      </p>
                      <p className="text-muted-foreground mt-1">
                        Pharmacy: <span className="font-semibold text-foreground"><AutoText text={(req as any).pharmacyName || "N/A"} /></span>
                      </p>
                      {(req as any).pharmacyAddress ? (
                        <p className="text-muted-foreground mt-1 text-sm"><AutoText text={(req as any).pharmacyAddress} /></p>
                      ) : null}
                      {(req as any).pharmacyLat && (req as any).pharmacyLng ? (
                        <p className="text-muted-foreground mt-1 text-sm">
                          Pickup Lat/Lng: {Number((req as any).pharmacyLat).toFixed(6)}, {Number((req as any).pharmacyLng).toFixed(6)}
                        </p>
                      ) : null}
                      <p className="text-muted-foreground mt-2 flex items-center gap-2">
                        <MapPin className="h-4 w-4" /> Drop Lat: {(req.userLat ?? "?").toString().substring(0,6)}, Lng: {(req.userLng ?? "?").toString().substring(0,6)}
                      </p>
                    </div>
                    
                    <div className="flex flex-col gap-3 min-w-[200px]">
                      <Button 
                        variant="secondary" 
                          onClick={() => {
                            const pLat = (req as any).pharmacyLat;
                            const pLng = (req as any).pharmacyLng;
                            if (pLat == null || pLng == null) return;
                            openMaps(Number(pLat), Number(pLng));
                          }}
                        className="w-full h-12 hover-elevate"
                      >
                        <Navigation className="mr-2 h-4 w-4" /> Navigate Pickup
                      </Button>

                      <Button 
                        variant="secondary" 
                          onClick={() => {
                            if (req.userLat == null || req.userLng == null) return;
                            openMaps(Number(req.userLat), Number(req.userLng));
                          }}
                        className="w-full h-12 hover-elevate"
                      >
                        <Navigation className="mr-2 h-4 w-4" /> Navigate Drop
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

            <h3 className="text-xl font-bold flex items-center gap-2">
              <ShieldAlert className="text-green-600 h-6 w-6" /> Medicine Orders
            </h3>

            {activeMedicineOrders.map((order) => (
              <Card key={`order-${order.id}`} className="border-2 border-green-500 shadow-md overflow-hidden relative">
                <div className="absolute top-0 left-0 w-full h-1 bg-green-500"></div>
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row justify-between gap-6">
                    <div>
                      <h4 className="text-xl font-black">Order #{order.id}</h4>
                      <p className="text-muted-foreground mt-1">Pharmacy: <AutoText text={(order as any).pharmacyName || "N/A"} /></p>
                      <p className="text-muted-foreground mt-1">Address: <AutoText text={order.deliveryAddress} /></p>
                      <p className="text-muted-foreground mt-1">Items:</p>
                      <div className="text-sm">
                        {order.items.map((item) => (
                          <div key={item.id}>
                            <AutoText text={item.medicineName} /> x {item.quantity}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-col gap-3 min-w-[220px]">
                      <Button
                        variant="secondary"
                        className="w-full h-12 hover-elevate"
                        onClick={() => {
                          if (order.userLat && order.userLng) openMaps(Number(order.userLat), Number(order.userLng));
                        }}
                        disabled={!order.userLat || !order.userLng}
                      >
                        <Navigation className="mr-2 h-4 w-4" /> Navigate Drop
                      </Button>
                      <Button
                        className="w-full h-12 bg-green-600 hover:bg-green-700"
                        onClick={() => updateOrderStatus.mutate({ id: order.id, orderStatus: "DELIVERED" })}
                        disabled={updateOrderStatus.isPending}
                      >
                        Mark Delivered
                      </Button>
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
