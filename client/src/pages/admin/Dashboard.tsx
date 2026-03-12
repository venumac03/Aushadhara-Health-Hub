import { Navbar } from "@/components/layout/Navbar";
import { useAuth } from "@/hooks/use-auth";
import { usePharmacies, useUpdatePharmacyStatus } from "@/hooks/use-pharmacies";
import { useDeliveryPartners, useUpdateDeliveryPartnerStatus } from "@/hooks/use-delivery-partners";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Check, X, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/lib/language";
import { AutoText } from "@/components/i18n/AutoText";

export default function AdminDashboard() {
  const { user } = useAuth();
  const { tt } = useLanguage();
  
  const { data: pharmacies } = usePharmacies();
  const updatePharmacy = useUpdatePharmacyStatus();
  
  const { data: deliveries } = useDeliveryPartners();
  const updateDelivery = useUpdateDeliveryPartnerStatus();

  // Basic admin guard. Real apps use strict backend checks.
  if (user?.role !== 'ADMIN') {
    return <div className="p-20 text-center text-xl">{tt("Access Denied. Admins only.")}</div>;
  }

  const pendingPharmacies = pharmacies?.filter(p => p.status === 'PENDING') || [];
  const pendingDeliveries = deliveries?.filter(d => d.status === 'PENDING') || [];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-8">
          <div className="p-3 bg-red-500/10 text-red-500 rounded-xl">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-3xl font-display font-bold">{tt("Admin Control Center")}</h1>
            <p className="text-muted-foreground">Manage approvals and network health.</p>
          </div>
        </div>

        <Tabs defaultValue="pharmacies" className="space-y-6">
          <TabsList className="bg-card border shadow-sm p-1 rounded-xl">
            <TabsTrigger value="pharmacies" className="rounded-lg">
              {tt("Pharmacies")} ({pendingPharmacies.length})
            </TabsTrigger>
            <TabsTrigger value="deliveries" className="rounded-lg">
              {tt("Delivery Partners")} ({pendingDeliveries.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pharmacies">
            <div className="space-y-4">
              {pendingPharmacies.map(pharm => (
                <Card key={pharm.id} className="border-border shadow-sm hover:shadow-md transition-all">
                  <CardContent className="p-6 flex flex-col sm:flex-row justify-between items-center gap-6">
                    <div>
                        <h3 className="text-xl font-bold"><AutoText text={pharm.storeName} /></h3>
                      <div className="text-muted-foreground text-sm mt-2 grid grid-cols-2 gap-x-6 gap-y-1">
                        <p>Owner: <AutoText text={pharm.ownerName} /></p>
                        <p>License: {pharm.drugLicenseNumber}</p>
                        <p>GST: {pharm.gstNumber}</p>
                        <p className="col-span-2 mt-1">Address: <AutoText text={pharm.address} /></p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        onClick={() => updatePharmacy.mutate({ id: pharm.id, status: 'APPROVED' })}
                        className="bg-green-600 hover:bg-green-700 text-white hover-elevate"
                      >
                        <Check className="mr-2 h-4 w-4"/> {tt("Approve")}
                      </Button>
                      <Button 
                        variant="destructive"
                        onClick={() => updatePharmacy.mutate({ id: pharm.id, status: 'REJECTED' })}
                        className="hover-elevate"
                      >
                        <X className="h-4 w-4"/>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {pendingPharmacies.length === 0 && (
                <div className="text-center py-20 text-muted-foreground border rounded-2xl">{tt("No pending pharmacy applications.")}</div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="deliveries">
            <div className="space-y-4">
              {pendingDeliveries.map(del => (
                <Card key={del.id} className="border-border shadow-sm hover:shadow-md transition-all">
                  <CardContent className="p-6 flex justify-between items-center">
                    <div>
                      <h3 className="text-xl font-bold">Delivery Partner App</h3>
                      <p className="text-muted-foreground text-sm mt-1">User ID: {del.userId}</p>
                      <p className="text-muted-foreground text-sm">Applied: {new Date(del.createdAt!).toLocaleDateString()}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        onClick={() => updateDelivery.mutate({ id: del.id, status: 'APPROVED' })}
                        className="bg-green-600 hover:bg-green-700 text-white hover-elevate"
                      >
                        <Check className="mr-2 h-4 w-4"/> {tt("Approve")}
                      </Button>
                      <Button 
                        variant="destructive"
                        onClick={() => updateDelivery.mutate({ id: del.id, status: 'REJECTED' })}
                        className="hover-elevate"
                      >
                        <X className="h-4 w-4"/>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {pendingDeliveries.length === 0 && (
                <div className="text-center py-20 text-muted-foreground border rounded-2xl">{tt("No pending delivery applications.")}</div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
