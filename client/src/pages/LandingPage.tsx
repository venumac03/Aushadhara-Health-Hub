import { Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Shield, Clock, HeartPulse, MapPin } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { EmergencyMode } from "@/components/emergency/EmergencyMode";
import { ChatbotDrawer } from "@/components/chat/ChatbotDrawer";
import { motion } from "framer-motion";
import { useLanguage } from "@/lib/language";

{/* hero scenic hospital interior modern */}
const HERO_BG = "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&q=80&w=2053&ixlib=rb-4.0.3";

export default function LandingPage() {
  const { user, isLoading } = useAuth();
  const { tt } = useLanguage();

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      
      <main className="flex-1">
        {/* Hero Section */}
        <div className="relative pt-20 pb-32 overflow-hidden">
          <div className="absolute inset-0 z-0">
            <img src={HERO_BG} alt="Hero" className="w-full h-full object-cover opacity-[0.07]" />
            <div className="absolute inset-0 bg-gradient-to-b from-background via-background/80 to-background" />
          </div>

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
              <Badge className="bg-primary/10 text-primary hover:bg-primary/20 mb-6 px-4 py-1.5 text-sm font-semibold rounded-full border border-primary/20">
                {tt("Rapid Emergency Delivery Network")}
              </Badge>
              <h1 className="text-5xl md:text-7xl font-black tracking-tight text-foreground mb-6">
                {tt("Critical Medicines.")} <br/>
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">{tt("Delivered in Minutes.")}</span>
              </h1>
              <p className="mt-4 text-xl text-muted-foreground max-w-2xl mx-auto mb-10">
                {tt("Aushadhara connects you instantly with nearby pharmacies and rapid delivery partners for urgent medical supplies and prescriptions.")}
              </p>
              
              {!isLoading && (
                <div className="flex flex-col sm:flex-row justify-center gap-4">
                  {user ? (
                    <Button size="lg" className="h-14 px-8 text-lg font-bold rounded-2xl hover-elevate shadow-xl shadow-primary/25" asChild>
                      <Link href="/user">{tt("Enter Patient Area")}</Link>
                    </Button>
                  ) : (
                    <>
                      <Button size="lg" className="h-14 px-8 text-lg font-bold rounded-2xl hover-elevate shadow-xl shadow-primary/25" asChild>
                        <Link href="/login">{tt("Sign In")}</Link>
                      </Button>
                      <Button size="lg" variant="outline" className="h-14 px-8 text-lg font-bold rounded-2xl border-2" asChild>
                        <Link href="/register">{tt("Sign Up")}</Link>
                      </Button>
                    </>
                  )}
                  <Button size="lg" variant="outline" className="h-14 px-8 text-lg font-bold rounded-2xl bg-background/50 backdrop-blur border-2 hover:bg-background/80" asChild>
                    <Link href="/pharmacist">{tt("Partner With Us")}</Link>
                  </Button>
                </div>
              )}
            </motion.div>
          </div>
        </div>

        {/* Features Section */}
        <div className="py-24 bg-muted/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                { icon: Clock, title: tt("30-Minute Reservations"), desc: tt("Reserve critical medicines instantly and pick them up without waiting in line.") },
                { icon: Shield, title: tt("Verified Pharmacies"), desc: tt("All partners are strictly vetted and licensed, ensuring genuine supplies.") },
                { icon: HeartPulse, title: tt("Emergency Dispatch"), desc: tt("1-click high-priority delivery using our network of rapid delivery agents.") }
              ].map((feature, i) => (
                <motion.div 
                  key={i}
                  initial={{ opacity: 0, y: 20 }} 
                  whileInView={{ opacity: 1, y: 0 }} 
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-card p-8 rounded-3xl border border-border/50 shadow-lg hover:shadow-xl transition-all"
                >
                  <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-6 text-primary">
                    <feature.icon className="h-7 w-7" />
                  </div>
                  <h3 className="text-2xl font-bold mb-3">{feature.title}</h3>
                  <p className="text-muted-foreground leading-relaxed">{feature.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </main>

      <EmergencyMode />
      <ChatbotDrawer />
    </div>
  );
}

// Just importing Badge since it wasn't explicitly provided above
function Badge({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 ${className}`} {...props}>{children}</div>
}
