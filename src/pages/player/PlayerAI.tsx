import { useState, useEffect } from "react";
import { Send, Bot, User, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { aiContextService } from "@/services/aiContext";
import { toast } from "sonner";

type Message = { role: "user" | "assistant"; content: string };

const PlayerAI = () => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Hey! I'm your AI training assistant. I can help you understand your coach's feedback, track your progress, and suggest training drills. What would you like to know?" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [context, setContext] = useState<any>(null);

  useEffect(() => {
    if (user) {
      loadContext();
    }
  }, [user]);

  const loadContext = async () => {
    if (!user) return;
    try {
      const ctx = await aiContextService.getPlayerContext(user.id);
      setContext(ctx);
    } catch (error) {
      console.error('Error loading context:', error);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || loading || !user) return;
    
    const userMessage = input.trim();
    setMessages(prev => [...prev, { role: "user", content: userMessage }]);
    setInput("");
    setLoading(true);

    try {
      // Load fresh context for each message
      const currentContext = context || await aiContextService.getPlayerContext(user.id);
      
      // Dynamically import groqService to avoid breaking app initialization
      const { groqService } = await import('@/services/groq');
      const response = await groqService.chat(
        [...messages, { role: "user", content: userMessage }],
        currentContext
      );

      setMessages(prev => [...prev, { role: "assistant", content: response }]);
    } catch (error: any) {
      console.error('Error getting AI response:', error);
      toast.error(error.message || "Failed to get AI response");
      setMessages(prev => [...prev, {
        role: "assistant",
        content: error.message?.includes('not available') 
          ? "AI service is currently unavailable. Please try again later."
          : "Sorry, I encountered an error. Please try again."
      }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">AI Coach</h1>
        <p className="text-muted-foreground text-sm mt-1">Your personal training assistant.</p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-panel flex flex-col" style={{ height: "calc(100vh - 220px)" }}>
          <div className="flex-1 p-6 overflow-auto space-y-4">
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : ""}`}>
                {msg.role === "assistant" && (
                  <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center shrink-0">
                    <Bot className="h-4 w-4 text-accent" />
                  </div>
                )}
                <div className={`max-w-[80%] p-3 rounded-lg text-sm ${
                  msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-secondary"
                }`}>
                  {msg.content}
                </div>
                {msg.role === "user" && (
                  <div className="w-8 h-8 rounded-full bg-accent flex items-center justify-center shrink-0">
                    <User className="h-4 w-4 text-accent-foreground" />
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="p-4 border-t border-border">
            <div className="flex gap-2">
              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleSend()}
                placeholder="Ask about drills, techniques, or your stats..."
                className="flex-1 bg-secondary border border-border rounded-lg px-4 py-2.5 text-sm outline-none focus:border-accent transition-colors"
              />
              <button 
                onClick={handleSend} 
                disabled={loading}
                className="bg-accent text-accent-foreground p-2.5 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="font-heading font-semibold text-sm uppercase tracking-wider text-muted-foreground">Your Data</h3>
          <div className="glass-panel p-4">
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Sessions:</span>
                <span className="font-mono">{context?.sessions?.length || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Feedback:</span>
                <span className="font-mono">{context?.feedback?.length || 0}</span>
              </div>
              {context?.players?.[0]?.jerseyNumber && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Jersey #:</span>
                  <span className="font-mono">{context.players[0].jerseyNumber}</span>
                </div>
              )}
              {context?.players?.[0]?.position && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Position:</span>
                  <span className="font-mono">{context.players[0].position}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default PlayerAI;
