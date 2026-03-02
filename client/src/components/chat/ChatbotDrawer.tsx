import { useState, useRef, useEffect } from "react";
import { MessageSquare, Send, Bot, AlertTriangle, ShieldAlert, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useChatbot } from "@/hooks/use-chatbot";
import { motion, AnimatePresence } from "framer-motion";

type Message = { role: "user" | "bot"; text: string; severity?: "MILD" | "MODERATE" | "SEVERE" };

export function ChatbotDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    { role: "bot", text: "Hello. Describe your symptoms. Note: I am an AI, not a doctor. Seek immediate help for emergencies." }
  ]);
  
  const chatMutation = useChatbot();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || chatMutation.isPending) return;

    const userMsg = input;
    setInput("");
    setMessages(prev => [...prev, { role: "user", text: userMsg }]);

    try {
      const res = await chatMutation.mutateAsync(userMsg);
      setMessages(prev => [...prev, { role: "bot", text: res.response, severity: res.severity }]);
    } catch (e) {
      setMessages(prev => [...prev, { role: "bot", text: "Sorry, I am having trouble connecting to the network right now." }]);
    }
  };

  const getSeverityColor = (sev?: string) => {
    switch(sev) {
      case "SEVERE": return "text-red-500 bg-red-500/10 border-red-500/20";
      case "MODERATE": return "text-orange-500 bg-orange-500/10 border-orange-500/20";
      case "MILD": return "text-green-600 bg-green-500/10 border-green-500/20";
      default: return "bg-primary/5 border-primary/10";
    }
  };

  const getSeverityIcon = (sev?: string) => {
    switch(sev) {
      case "SEVERE": return <ShieldAlert className="h-4 w-4 text-red-500 mb-1" />;
      case "MODERATE": return <AlertTriangle className="h-4 w-4 text-orange-500 mb-1" />;
      case "MILD": return <Activity className="h-4 w-4 text-green-600 mb-1" />;
      default: return null;
    }
  };

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 left-6 h-14 w-14 rounded-full shadow-xl bg-primary text-primary-foreground hover:bg-primary/90 hover-elevate z-40"
        size="icon"
      >
        <MessageSquare className="h-6 w-6" />
      </Button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            className="fixed bottom-24 left-6 z-50 w-[350px] sm:w-[400px] h-[500px]"
          >
            <Card className="h-full flex flex-col shadow-2xl border-2 border-primary/20 overflow-hidden bg-background/95 backdrop-blur-xl">
              <div className="bg-primary p-4 text-primary-foreground flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <Bot className="h-6 w-6" />
                  <div>
                    <h3 className="font-bold">Aushadhara Triage AI</h3>
                    <p className="text-xs text-primary-foreground/70">Symptom Assessment</p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)} className="text-primary-foreground hover:bg-primary-foreground/20 rounded-full">
                  <MessageSquare className="h-5 w-5" />
                </Button>
              </div>
              
              <div className="bg-destructive/10 p-2 text-xs text-center text-destructive font-medium border-b border-destructive/20">
                Disclaimer: AI is not a doctor. In emergency, dial 112.
              </div>

              <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[80%] rounded-2xl p-3 border ${msg.role === "user" ? "bg-primary text-primary-foreground rounded-tr-sm" : `rounded-tl-sm ${getSeverityColor(msg.severity)}`}`}>
                      {msg.role === "bot" && msg.severity && (
                        <div className="flex items-center gap-1 font-bold text-xs mb-1 uppercase">
                          {getSeverityIcon(msg.severity)} {msg.severity} SEVERITY
                        </div>
                      )}
                      <p className="text-sm leading-relaxed">{msg.text}</p>
                    </div>
                  </div>
                ))}
                {chatMutation.isPending && (
                  <div className="flex justify-start">
                    <div className="bg-muted p-3 rounded-2xl rounded-tl-sm flex gap-1">
                      <div className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" />
                      <div className="w-2 h-2 bg-primary/40 rounded-full animate-bounce delay-75" />
                      <div className="w-2 h-2 bg-primary/40 rounded-full animate-bounce delay-150" />
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 border-t bg-background">
                <form onSubmit={handleSend} className="flex gap-2">
                  <Input 
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Describe symptoms..."
                    className="rounded-full bg-muted/50 border-none focus-visible:ring-primary/20"
                    disabled={chatMutation.isPending}
                  />
                  <Button type="submit" size="icon" disabled={!input.trim() || chatMutation.isPending} className="rounded-full shadow-md">
                    <Send className="h-4 w-4" />
                  </Button>
                </form>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
