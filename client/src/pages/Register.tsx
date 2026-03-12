import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Navbar } from "@/components/layout/Navbar";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Pill } from "lucide-react";
import { useLanguage } from "@/lib/language";

export default function Register() {
  const [, setLocation] = useLocation();
  const { user, isLoading } = useAuth();
  const { toast } = useToast();
  const { tt } = useLanguage();
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"request" | "verify">("request");
  const [submitting, setSubmitting] = useState(false);

  if (!isLoading && user) {
    setLocation("/");
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (step === "request") {
        const res = await fetch("/api/auth/request-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            email,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast({
            title: "OTP request failed",
            description: data.message || "Please check your details and try again.",
            variant: "destructive",
          });
          setSubmitting(false);
          return;
        }
        setStep("verify");
        toast({ title: "OTP sent", description: "Check server console for OTP (dev mode)." });
        setSubmitting(false);
        return;
      }

      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, otp: code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          title: "Signup failed",
          description: data.message || "Invalid OTP.",
          variant: "destructive",
        });
        setSubmitting(false);
        return;
      }

      toast({ title: "Account created", description: "You are now signed in." });
      setLocation("/");
      window.location.reload();
    } catch (err) {
      toast({
        title: "Registration failed",
        description: "Please check your connection and try again.",
        variant: "destructive",
      });
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md border-2 shadow-xl">
          <CardHeader className="space-y-1 text-center">
            <div className="flex justify-center mb-4">
              <div className="p-3 rounded-2xl bg-primary/10">
                <Pill className="h-8 w-8 text-primary" />
              </div>
            </div>
            <CardTitle className="text-2xl font-bold">{tt("Create an account")}</CardTitle>
            <CardDescription>{tt("Sign up securely using OTP verification.")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">{tt("First name")}</Label>
                  <Input
                    id="firstName"
                    type="text"
                    placeholder="First name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">{tt("Last name")}</Label>
                  <Input
                    id="lastName"
                    type="text"
                    placeholder="Last name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                    className="h-11"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">{tt("Email")}</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-11"
                />
              </div>
              {step === "verify" && (
                <div className="space-y-2">
                  <Label htmlFor="code">{tt("OTP Code")}</Label>
                  <Input
                    id="code"
                    type="text"
                    inputMode="numeric"
                    placeholder="6-digit code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    required
                    className="h-11"
                  />
                </div>
              )}
              <Button type="submit" className="w-full h-11 text-base font-semibold" disabled={submitting}>
                {submitting ? (step === "request" ? "Sending OTP…" : "Verifying…") : step === "request" ? tt("Send OTP") : tt("Verify & Create Account")}
              </Button>
            </form>
            <p className="mt-4 text-center text-sm text-muted-foreground">
              {tt("Already have an account?")}{" "}
              <Link href="/login" className="font-medium text-primary hover:underline">
                {tt("Sign In")}
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
