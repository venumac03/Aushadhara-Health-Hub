import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { EmergencyMode } from "@/components/emergency/EmergencyMode";
import { ChatbotDrawer } from "@/components/chat/ChatbotDrawer";
import { useAuth } from "@/hooks/use-auth";
import { useMedicines } from "@/hooks/use-medicines";
import { useReservations, useCreateReservation } from "@/hooks/use-reservations";
import { useEmergencyRequests } from "@/hooks/use-emergency-requests";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, MapPin, Package, Clock, ShieldAlert } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function UserDashboard() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const { data: medicines, isLoading: medsLoading } = useMedicines({ query: search });
  const { data: reservations } = useReservations();
  const { data: emergencyRequests } = useEmergencyRequests();
  const createReservation = useCreateReservation();
  const { toast } = useToast();

  const handleReserve = async (medicineId: number, pharmacyId: number) => {
    try {
      await createReservation.mutateAsync({
        userId: user!.id,
        medicineId,
        pharmacyId,
        quantity: 1, // simplified for MVP
      });
      toast({ title: "Medicine Reserved!", description: "You have 30 minutes to pick it up." });
    } catch (e) {
      toast({ title: "Reservation Failed", variant: "destructive" });
    }
  };

  if (!user) return null; // Let app routing or useAuth handle unauthorized

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-display font-bold">Welcome back, {user.firstName || "User"}</h1>
          <p className="text-muted-foreground mt-1">Manage your medical supplies and reservations.</p>
        </div>

        <Tabs defaultValue="search" className="space-y-6">
          <TabsList className="bg-card border shadow-sm p-1 rounded-xl">
            <TabsTrigger value="search" className="rounded-lg">Search Medicines</TabsTrigger>
            <TabsTrigger value="reservations" className="rounded-lg">My Reservations</TabsTrigger>
            <TabsTrigger value="requests" className="rounded-lg">Emergency Requests</TabsTrigger>
          </TabsList>

          <TabsContent value="search" className="space-y-6">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground h-5 w-5" />
              <Input 
                placeholder="Search by medicine name or salt composition..." 
                className="pl-12 h-14 text-lg rounded-2xl shadow-sm border-2 bg-card focus-visible:ring-primary/20"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {medsLoading ? (
                <div className="col-span-full py-20 text-center text-muted-foreground animate-pulse">Loading...</div>
              ) : medicines?.length === 0 ? (
                <div className="col-span-full py-20 text-center">
                  <Package className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                  <p className="text-lg text-muted-foreground font-medium">No medicines found</p>
                </div>
              ) : (
                medicines?.map(med => (
                  <Card key={med.id} className="overflow-hidden hover:shadow-lg transition-all border-border/60 hover:border-primary/30">
                    <CardHeader className="bg-muted/30 pb-4 border-b">
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-xl">{med.name}</CardTitle>
                          <CardDescription className="mt-1 font-medium">{med.saltComposition}</CardDescription>
                        </div>
                        <div className="bg-primary/10 text-primary font-bold px-3 py-1 rounded-lg text-lg">
                          ₹{med.price}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      <div className="flex items-center justify-between mb-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4"/> Pharmacy #{med.pharmacyId}</span>
                        <span className="flex items-center gap-1.5 font-medium text-foreground"><Package className="h-4 w-4"/> {med.stock} in stock</span>
                      </div>
                      <Button 
                        onClick={() => handleReserve(med.id, med.pharmacyId)}
                        disabled={med.stock <= 0 || createReservation.isPending}
                        className="w-full h-12 text-base font-semibold hover-elevate shadow-md"
                      >
                        Reserve (30 Mins)
                      </Button>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="reservations">
            <Card className="border-border/60 shadow-md rounded-2xl overflow-hidden">
              <div className="divide-y">
                {reservations?.map(res => (
                  <div key={res.id} className="p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:bg-muted/20 transition-colors">
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-primary/10 rounded-xl">
                        <Clock className="h-6 w-6 text-primary" />
                      </div>
                      <div>
                        <h4 className="font-bold text-lg">Reservation #{res.id}</h4>
                        <p className="text-muted-foreground text-sm flex items-center gap-2 mt-1">
                          Expires: {new Date(res.expiresAt).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <span className={`px-4 py-1.5 rounded-full text-sm font-bold w-full sm:w-auto text-center ${res.status === 'RESERVED' ? 'bg-yellow-500/10 text-yellow-600' : 'bg-muted text-muted-foreground'}`}>
                        {res.status}
                      </span>
                    </div>
                  </div>
                ))}
                {(!reservations || reservations.length === 0) && (
                  <div className="p-12 text-center text-muted-foreground font-medium">No active reservations.</div>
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
    </div>
  );
}
