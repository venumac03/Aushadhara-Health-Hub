import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { useAuth } from "@/hooks/use-auth";
import { usePharmacies, useCreatePharmacy, useTogglePharmacyOpen } from "@/hooks/use-pharmacies";
import { useMedicines, useCreateMedicine } from "@/hooks/use-medicines";
import { useEmergencyRequests, useUpdateEmergencyRequestStatus } from "@/hooks/use-emergency-requests";
import { usePharmacyReservationHistory } from "@/hooks/use-reservations";
import { useOrders, useAssignOrderDelivery, useUpdateOrderStatus } from "@/hooks/use-orders";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Store, Plus, PowerOff, ShieldAlert, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { useLanguage } from "@/lib/language";
import { AutoText } from "@/components/i18n/AutoText";

export default function PharmacistDashboard() {
  const { user } = useAuth();
  const { tt } = useLanguage();
  const { data: pharmacies } = usePharmacies();
  const createPharmacy = useCreatePharmacy();
  const toggleOpen = useTogglePharmacyOpen();
  
  const myPharmacy = pharmacies?.find(p => p.userId === user?.id);
  
  const { data: medicines } = useMedicines({ pharmacyId: myPharmacy?.id });
  const { data: pharmacyReservations } = usePharmacyReservationHistory({ enabled: !!myPharmacy });
  const { data: pharmacyOrders } = useOrders(
    { pharmacyId: myPharmacy?.id, limit: 200 },
    { enabled: !!myPharmacy, refetchInterval: 5000 },
  );
  const createMedicine = useCreateMedicine();
  const { data: emergencyReqs } = useEmergencyRequests(
    { pharmacyId: myPharmacy?.id, limit: 150 },
    { enabled: !!myPharmacy, refetchInterval: 5000 },
  );
  const updateEmergencyReq = useUpdateEmergencyRequestStatus();
  const assignOrderDelivery = useAssignOrderDelivery();
  const updateOrderStatus = useUpdateOrderStatus();
  const { toast } = useToast();

  const [isAddingMed, setIsAddingMed] = useState(false);

  const handleRegisterPharmacy = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await createPharmacy.mutateAsync({
        storeName: fd.get("storeName") as string,
        ownerName: fd.get("ownerName") as string,
        contactNumber: fd.get("contactNumber") as string,
        drugLicenseNumber: fd.get("drugLicenseNumber") as string,
        gstNumber: fd.get("gstNumber") as string,
        address: fd.get("address") as string,
        lat: "0", // Mock location for demo
        lng: "0",
      });
      toast({ title: "Application Submitted", description: "Pending admin approval." });
    } catch (e) {
      toast({ title: "Error", variant: "destructive" });
    }
  };

  const handleAddMedicine = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await createMedicine.mutateAsync({
        pharmacyId: myPharmacy!.id,
        name: fd.get("name") as string,
        saltComposition: fd.get("salt") as string,
        price: fd.get("price") as string,
        stock: Number(fd.get("stock")),
        isEmergencyItem: fd.get("isEmergency") === 'on',
      });
      setIsAddingMed(false);
      toast({ title: "Medicine added" });
    } catch (e) {
      toast({ title: "Error adding medicine", variant: "destructive" });
    }
  };

  if (!myPharmacy) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-2xl mx-auto px-4 py-12">
          <Card className="border-border/60 shadow-xl rounded-2xl">
            <CardHeader className="bg-muted/30 border-b pb-6">
              <div className="w-16 h-16 bg-primary/10 text-primary rounded-2xl flex items-center justify-center mb-4">
                <Store className="w-8 h-8" />
              </div>
              <CardTitle className="text-3xl">{tt("Partner With Aushadhara")}</CardTitle>
              <CardDescription className="text-base">{tt("Register your pharmacy to join the emergency network.")}</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={handleRegisterPharmacy} className="space-y-4">
                <Input name="storeName" placeholder="Store Name" required className="h-12" />
                <Input name="ownerName" placeholder="Owner Name" required className="h-12" />
                <Input name="contactNumber" placeholder="Contact Number" required className="h-12" />
                <Input name="drugLicenseNumber" placeholder="Drug License Number" required className="h-12" />
                <Input name="gstNumber" placeholder="GST Number" required className="h-12" />
                <Input name="address" placeholder="Full Address" required className="h-12" />
                <Button type="submit" disabled={createPharmacy.isPending} className="w-full h-12 text-lg hover-elevate">
                  {tt("Submit Application")}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (myPharmacy.status === "PENDING") {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-2xl mx-auto px-4 py-20 text-center">
          <div className="w-24 h-24 bg-yellow-500/10 text-yellow-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <Store className="w-12 h-12" />
          </div>
          <h2 className="text-3xl font-bold mb-2">{tt("Application Under Review")}</h2>
          <p className="text-muted-foreground text-lg">Our team is verifying your details. You will be notified once approved.</p>
        </div>
      </div>
    );
  }

  const myEmergencyReqs = emergencyReqs?.filter(r => r.pharmacyId === myPharmacy.id) || [];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-display font-bold">{myPharmacy.storeName} Dashboard</h1>
            <p className="text-muted-foreground mt-1 text-lg"><AutoText text={myPharmacy.address} /></p>
          </div>
          <Button 
            variant={myPharmacy.isOpen ? "default" : "destructive"}
            className="h-12 px-6 rounded-xl hover-elevate shadow-md font-bold"
            onClick={() => toggleOpen.mutate({ id: myPharmacy.id, isOpen: !myPharmacy.isOpen })}
            disabled={toggleOpen.isPending}
          >
            <PowerOff className="mr-2 h-5 w-5" />
            {myPharmacy.isOpen ? "STORE IS OPEN" : "STORE IS CLOSED"}
          </Button>
        </div>

        <Tabs defaultValue="inventory" className="space-y-6">
          <TabsList className="bg-card border shadow-sm p-1 rounded-xl">
            <TabsTrigger value="inventory" className="rounded-lg">{tt("Inventory")}</TabsTrigger>
            <TabsTrigger value="reservations" className="rounded-lg">{tt("Reserved Medicines")}</TabsTrigger>
            <TabsTrigger value="orders" className="rounded-lg">{tt("Orders")}</TabsTrigger>
            <TabsTrigger value="emergencies" className="rounded-lg">
              Emergency Requests
              {myEmergencyReqs.filter(r => r.status === 'PENDING').length > 0 && (
                <span className="ml-2 bg-destructive text-white text-xs px-2 py-0.5 rounded-full animate-pulse">
                  {myEmergencyReqs.filter(r => r.status === 'PENDING').length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="inventory">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold">{tt("Manage Medicines")}</h3>
              <Dialog open={isAddingMed} onOpenChange={setIsAddingMed}>
                <DialogTrigger asChild>
                  <Button className="hover-elevate"><Plus className="mr-2 h-4 w-4"/> {tt("Add Medicine")}</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Medicine</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleAddMedicine} className="space-y-4 pt-4">
                    <Input name="name" placeholder="Medicine Name" required />
                    <Input name="salt" placeholder="Salt Composition" required />
                    <div className="grid grid-cols-2 gap-4">
                      <Input name="price" type="number" step="0.01" placeholder="Price (₹)" required />
                      <Input name="stock" type="number" placeholder="Initial Stock" required />
                    </div>
                    <label className="flex items-center gap-2 border p-4 rounded-xl cursor-pointer hover:bg-muted/50">
                      <input type="checkbox" name="isEmergency" className="w-5 h-5 accent-red-600" />
                      <div>
                        <p className="font-bold text-red-600">Flag as Emergency Item</p>
                        <p className="text-xs text-muted-foreground">Will appear in the 1-click SOS mode</p>
                      </div>
                    </label>
                    <Button type="submit" disabled={createMedicine.isPending} className="w-full h-12">Save Medicine</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <Card className="border-border/60 shadow-md">
              <div className="divide-y">
                {medicines?.map(med => (
                  <div key={med.id} className="p-4 flex justify-between items-center hover:bg-muted/10 transition-colors">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-lg"><AutoText text={med.name} /></h4>
                        {med.isEmergencyItem && <span className="bg-red-100 text-red-700 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border border-red-200">SOS</span>}
                      </div>
                      <p className="text-sm text-muted-foreground"><AutoText text={med.saltComposition} /></p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-green-600">₹{med.price}</p>
                      <p className="text-sm text-muted-foreground">Stock: {med.stock}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="reservations">
            <Card className="border-border/60 shadow-md">
              <CardHeader>
                <CardTitle>Reservation History</CardTitle>
                <CardDescription>
                  Medicines reserved by users in your pharmacy.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {pharmacyReservations?.length ? (
                  pharmacyReservations.map((entry) => (
                    <div key={entry.id} className="rounded-xl border p-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                          <p className="font-bold text-base"><AutoText text={entry.medicineName} /></p>
                          <p className="text-sm text-muted-foreground">
                            Reserved by: {entry.userName} {entry.userEmail ? `(${entry.userEmail})` : ""}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Qty: {entry.quantity} • {new Date(entry.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary w-fit">
                          {entry.status}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-12 text-muted-foreground">No reservation history yet.</div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="orders">
            <Card className="border-border/60 shadow-md">
              <CardHeader>
                <CardTitle>Medicine Orders</CardTitle>
                <CardDescription>
                  User orders sent to your pharmacy. Confirm and dispatch to delivery partner.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {pharmacyOrders?.length ? (
                  pharmacyOrders.map((order) => (
                    <div key={order.id} className="rounded-xl border p-4">
                      <div className="flex flex-col gap-2">
                        <p className="font-bold">Order #{order.id}</p>
                        <p className="text-sm text-muted-foreground">
                          Status: {order.orderStatus} • Amount: ₹{order.totalAmount}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Address: {order.deliveryAddress}
                        </p>
                        <div className="text-sm">
                          {order.items.map((item) => (
                            <div key={item.id}>
                              <AutoText text={item.medicineName} /> x {item.quantity} @ ₹{item.unitPrice}
                            </div>
                          ))}
                        </div>
                        <div className="flex gap-2 pt-1">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={updateOrderStatus.isPending || order.orderStatus !== "PLACED"}
                            onClick={() => updateOrderStatus.mutate({ id: order.id, orderStatus: "CONFIRMED" })}
                          >
                            Confirm
                          </Button>
                          <Button
                            size="sm"
                            disabled={assignOrderDelivery.isPending || (order.orderStatus !== "CONFIRMED" && order.orderStatus !== "PLACED")}
                            onClick={() => assignOrderDelivery.mutate({ id: order.id })}
                          >
                            Send To Delivery Partner
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-12 text-muted-foreground">No orders yet.</div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="emergencies">
            <div className="grid gap-4">
              {myEmergencyReqs.map(req => (
                <Card key={req.id} className={`border-2 ${req.status === 'PENDING' ? 'border-red-500 shadow-red-500/20 shadow-lg' : 'border-border'}`}>
                  <CardContent className="p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="flex gap-4 items-start">
                      <div className={`p-3 rounded-full ${req.status === 'PENDING' ? 'bg-red-500 text-white animate-pulse' : 'bg-muted'}`}>
                        <ShieldAlert className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="font-bold text-xl text-foreground">Req #{req.id}</h3>
                        <p className="text-muted-foreground">
                          Medicine: <AutoText text={(req as any).medicineName || "N/A"} /> • Qty: {req.quantity} • Med ID: {req.medicineId ?? "-"}
                        </p>
                        <p className="text-muted-foreground text-sm">
                          Assigned Delivery Partner: {req.deliveryPartnerId ?? "Not assigned yet"}
                        </p>
                      </div>
                    </div>
                    
                    {req.status === 'PENDING' ? (
                      <Button 
                        onClick={() => updateEmergencyReq.mutate({ id: req.id, status: "ACCEPTED" })}
                        disabled={updateEmergencyReq.isPending}
                        className="bg-green-600 hover:bg-green-700 text-white font-bold px-8 h-12 hover-elevate"
                      >
                        <CheckCircle2 className="mr-2 h-5 w-5" /> Pack & Assign Delivery
                      </Button>
                    ) : (
                      <span className="px-4 py-2 bg-muted text-muted-foreground rounded-full font-bold text-sm">
                        {req.status}
                      </span>
                    )}
                  </CardContent>
                </Card>
              ))}
              {myEmergencyReqs.length === 0 && (
                <div className="py-20 text-center text-muted-foreground">No emergency requests right now.</div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
