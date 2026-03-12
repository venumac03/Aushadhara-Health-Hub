import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Pill, LogOut, User as UserIcon, Bell, Languages } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useReminders, useCreateReminder } from "@/hooks/use-reminders";
import { useReservations } from "@/hooks/use-reservations";
import { useToast } from "@/hooks/use-toast";
import { getLanguageLabel, useLanguage, type AppLanguage } from "@/lib/language";

export function Navbar() {
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [location] = useLocation();
  const [isReminderOpen, setIsReminderOpen] = useState(false);
  const [medicineName, setMedicineName] = useState("");
  const [reminderTime, setReminderTime] = useState("08:00");
  const [timesPerDay, setTimesPerDay] = useState("1");
  const { toast } = useToast();
  const { data: reminders = [] } = useReminders({ enabled: !!user });
  const { data: reservations = [] } = useReservations({ enabled: !!user });
  const createReminder = useCreateReminder();

  const isEmergencyActive = document.body.classList.contains('emergency-mode');
  const unreadCount = reminders.length + reservations.length;

  const latestReservations = useMemo(
    () => [...reservations].sort((a, b) => Number(new Date(b.createdAt)) - Number(new Date(a.createdAt))).slice(0, 5),
    [reservations],
  );

  const upcomingReminders = useMemo(
    () =>
      [...reminders]
        .sort((a, b) => Number(new Date(a.startDate)) - Number(new Date(b.startDate)))
        .slice(0, 8),
    [reminders],
  );

  const handleCreateReminder = async () => {
    if (!medicineName.trim()) {
      toast({ title: "Medicine name is required", variant: "destructive" });
      return;
    }

    const frequency = Math.max(1, Number(timesPerDay) || 1);
    const [h, m] = reminderTime.split(":").map((v) => Number(v));
    const startDate = new Date();
    startDate.setHours(Number.isFinite(h) ? h : 8, Number.isFinite(m) ? m : 0, 0, 0);
    if (startDate.getTime() <= Date.now()) {
      startDate.setDate(startDate.getDate() + 1);
    }

    try {
      await createReminder.mutateAsync({
        medicineName: medicineName.trim(),
        totalQuantity: frequency * 30,
        dosagePerIntake: 1,
        frequencyPerDay: frequency,
        startDate,
      });

      if (typeof window !== "undefined" && "Notification" in window) {
        if (Notification.permission === "default") {
          await Notification.requestPermission();
        }
        if (Notification.permission === "granted") {
          new Notification("Medicine reminder added", {
            body: `${medicineName.trim()} at ${reminderTime}, ${frequency} time(s) per day.`,
          });
        }
      }

      toast({ title: "Reminder added", description: "You will receive reminder updates in this panel." });
      setMedicineName("");
      setTimesPerDay("1");
      setReminderTime("08:00");
    } catch {
      toast({ title: "Failed to add reminder", variant: "destructive" });
    }
  };

  return (
    <nav className={`sticky top-0 z-50 w-full border-b backdrop-blur-xl ${isEmergencyActive ? 'bg-black/90 border-red-500/50 text-yellow-400' : 'bg-background/80 border-border/40'}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link href="/" className="flex items-center gap-2 group">
            <div className={`p-2 rounded-xl transition-all duration-300 ${isEmergencyActive ? 'bg-red-500/20 text-red-500' : 'bg-primary/10 text-primary group-hover:bg-primary/20'}`}>
              <Pill className="h-6 w-6" />
            </div>
            <span className="font-display font-bold text-xl tracking-tight">Aushadhara</span>
          </Link>

          <div className="flex items-center gap-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="hover-elevate">
                  <Languages className="mr-2 h-4 w-4" />
                  {getLanguageLabel(language)}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuLabel>{t("language", "Language")}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {(["en", "te", "hi"] as AppLanguage[]).map((lang) => (
                  <DropdownMenuItem
                    key={lang}
                    onClick={() => setLanguage(lang)}
                    className="cursor-pointer"
                  >
                    {getLanguageLabel(lang)} {lang === language ? "✓" : ""}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            {user ? (
              <>
                <div className="hidden md:flex gap-1 mr-4">
                  <Button variant={location.startsWith('/user') ? 'secondary' : 'ghost'} asChild className="hover-elevate">
                    <Link href="/user">{t("patientArea", "Patient Area")}</Link>
                  </Button>
                  <Button variant={location.startsWith('/pharmacist') ? 'secondary' : 'ghost'} asChild className="hover-elevate">
                    <Link href="/pharmacist">{t("pharmacist", "Pharmacist")}</Link>
                  </Button>
                  <Button variant={location.startsWith('/delivery') ? 'secondary' : 'ghost'} asChild className="hover-elevate">
                    <Link href="/delivery">{t("delivery", "Delivery")}</Link>
                  </Button>
                  {user.role === 'ADMIN' && (
                    <Button variant={location.startsWith('/admin') ? 'secondary' : 'ghost'} asChild className="hover-elevate text-destructive">
                      <Link href="/admin">{t("admin", "Admin")}</Link>
                    </Button>
                  )}
                </div>

                <Sheet open={isReminderOpen} onOpenChange={setIsReminderOpen}>
                  <SheetTrigger asChild>
                    <Button variant="ghost" size="icon" className="relative hover-elevate">
                      <Bell className="h-5 w-5" />
                      {unreadCount > 0 ? (
                        <span className="absolute -right-1 -top-1 min-w-5 h-5 px-1 rounded-full bg-destructive text-[10px] text-white flex items-center justify-center">
                          {Math.min(unreadCount, 99)}
                        </span>
                      ) : null}
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="right" className="w-[420px] sm:max-w-[420px] overflow-y-auto">
                    <SheetHeader>
                      <SheetTitle>Reminder & Updates</SheetTitle>
                      <SheetDescription>
                        Add medicine reminders and track latest order updates.
                      </SheetDescription>
                    </SheetHeader>

                    <div className="mt-6 space-y-3 rounded-xl border p-4">
                      <h4 className="text-sm font-semibold">Add Medicine Reminder</h4>
                      <div className="space-y-2">
                        <Label htmlFor="medicine-name">Medicine Name</Label>
                        <Input
                          id="medicine-name"
                          placeholder="e.g. Paracetamol 500mg"
                          value={medicineName}
                          onChange={(e) => setMedicineName(e.target.value)}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <Label htmlFor="reminder-time">Time</Label>
                          <Input
                            id="reminder-time"
                            type="time"
                            value={reminderTime}
                            onChange={(e) => setReminderTime(e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="times-per-day">Times Per Day</Label>
                          <Input
                            id="times-per-day"
                            type="number"
                            min={1}
                            max={12}
                            value={timesPerDay}
                            onChange={(e) => setTimesPerDay(e.target.value)}
                          />
                        </div>
                      </div>
                      <Button onClick={handleCreateReminder} disabled={createReminder.isPending} className="w-full">
                        {createReminder.isPending ? "Saving..." : "Save Reminder"}
                      </Button>
                    </div>

                    <div className="mt-6 space-y-3">
                      <h4 className="text-sm font-semibold">Upcoming Medicine Reminders</h4>
                      {upcomingReminders.length === 0 ? (
                        <div className="rounded-xl border p-3 text-sm text-muted-foreground">No reminders added yet.</div>
                      ) : (
                        upcomingReminders.map((r) => (
                          <div key={r.id} className="rounded-xl border p-3">
                            <div className="font-medium">{r.medicineName}</div>
                            <div className="text-xs text-muted-foreground">
                              {new Date(r.startDate).toLocaleString()} • {r.frequencyPerDay} time(s)/day
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="mt-6 space-y-3">
                      <h4 className="text-sm font-semibold">Order Updates</h4>
                      {latestReservations.length === 0 ? (
                        <div className="rounded-xl border p-3 text-sm text-muted-foreground">No order updates yet.</div>
                      ) : (
                        latestReservations.map((r) => (
                          <div key={r.id} className="rounded-xl border p-3">
                            <div className="font-medium">Reservation #{r.id}</div>
                            <div className="text-xs text-muted-foreground">
                              Status: {r.status} • {new Date(r.createdAt).toLocaleString()}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </SheetContent>
                </Sheet>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="relative h-10 w-10 rounded-full hover-elevate">
                      <Avatar className="h-10 w-10 border-2 border-primary/20">
                        <AvatarImage src={user.profileImageUrl || ''} alt={user.firstName || 'User'} />
                        <AvatarFallback className="bg-primary/10 text-primary">
                          <UserIcon className="h-5 w-5" />
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56" align="end" forceMount>
                    <DropdownMenuLabel className="font-normal">
                      <div className="flex flex-col space-y-1">
                        <p className="text-sm font-medium leading-none">{user.firstName} {user.lastName}</p>
                        <p className="text-xs leading-none text-muted-foreground">
                          {user.email}
                        </p>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="md:hidden" asChild>
                      <Link href="/user">{t("patientArea", "Patient Area")}</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="md:hidden" asChild>
                      <Link href="/pharmacist">{t("pharmacist", "Pharmacist")}</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="md:hidden" asChild>
                      <Link href="/delivery">{t("delivery", "Delivery")}</Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator className="md:hidden" />
                    <DropdownMenuItem onClick={() => logout()} className="text-destructive focus:bg-destructive/10 cursor-pointer">
                      <LogOut className="mr-2 h-4 w-4" />
                      <span>{t("logOut", "Log out")}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Button asChild variant="ghost" className="hover-elevate">
                  <Link href="/login">{t("signIn", "Sign In")}</Link>
                </Button>
                <Button asChild className="hover-elevate shadow-lg shadow-primary/20">
                  <Link href="/register">{t("signUp", "Sign Up")}</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
