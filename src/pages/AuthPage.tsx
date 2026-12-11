import { useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Users, Zap, ArrowLeft } from "lucide-react";
import playbookLogo from "@/assets/playbook-logo.png";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const AuthPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { signIn, signUp } = useAuth();
  const isSignup = searchParams.get("mode") === "signup";
  const preselectedRole = searchParams.get("role") as "coach" | "player" | null;

  const [mode, setMode] = useState<"login" | "signup">(isSignup ? "signup" : "login");
  const [role, setRole] = useState<"coach" | "player" | null>(preselectedRole);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    if (mode === "signup" && !role) {
      setError("Please select a role");
      return;
    }

    if (!email || !password) {
      setError("Please fill in all fields");
      return;
    }

    if (mode === "signup" && !name) {
      setError("Please enter your name");
      return;
    }

    setLoading(true);

    try {
      if (mode === "signup" && role) {
        await signUp(email, password, name, role);
        toast.success("Account created successfully!");
        navigate(role === "player" ? "/player" : "/coach");
    } else {
        const user = await signIn(email, password);
        toast.success("Signed in successfully!");
        navigate(user?.role === "player" ? "/player" : "/coach");
      }
    } catch (err: any) {
      let errorMessage = err.message || "An error occurred. Please try again.";
      
      // Handle specific Supabase errors
      if (err.message?.includes("rate limit") || err.message?.includes("Email rate limit")) {
        errorMessage = "Too many signup attempts. Please wait a few minutes and try again, or disable email confirmation in Supabase settings for development.";
      } else if (err.message?.includes("User already registered")) {
        errorMessage = "An account with this email already exists. Please sign in instead.";
      } else if (err.message?.includes("Invalid login credentials")) {
        errorMessage = "Invalid email or password. Please try again.";
      }
      
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left - Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative items-center justify-center bg-[radial-gradient(ellipse_at_center,hsl(217_91%_53%/0.15),transparent_70%)]">
        <div className="text-center px-12">
          <img src={playbookLogo} alt="Playbook" className="h-12 invert mx-auto mb-8" />
          <h2 className="text-3xl font-heading font-bold mb-4">Coaching Intelligence,<br /><span className="gradient-text">Reimagined</span></h2>
          <p className="text-muted-foreground max-w-md mx-auto">Join thousands of coaches and players using AI to unlock performance potential.</p>
        </div>
      </div>

      {/* Right - Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors">
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>

          <h1 className="text-2xl font-heading font-bold mb-2">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="text-muted-foreground mb-8 text-sm">
            {mode === "login" ? "Sign in to access your dashboard." : "Get started with Playbook in seconds."}
          </p>

          {/* Role Selection for Signup */}
          {mode === "signup" && (
            <div className="grid grid-cols-2 gap-3 mb-6">
              <button
                onClick={() => setRole("coach")}
                className={`glass-panel p-4 text-center transition-all ${role === "coach" ? "border-primary glow-primary" : "hover:border-muted-foreground/30"}`}
              >
                <Users className={`h-6 w-6 mx-auto mb-2 ${role === "coach" ? "text-primary" : "text-muted-foreground"}`} />
                <span className={`text-sm font-medium ${role === "coach" ? "text-foreground" : "text-muted-foreground"}`}>Coach</span>
              </button>
              <button
                onClick={() => setRole("player")}
                className={`glass-panel p-4 text-center transition-all ${role === "player" ? "border-accent glow-accent" : "hover:border-muted-foreground/30"}`}
              >
                <Zap className={`h-6 w-6 mx-auto mb-2 ${role === "player" ? "text-accent" : "text-muted-foreground"}`} />
                <span className={`text-sm font-medium ${role === "player" ? "text-foreground" : "text-muted-foreground"}`}>Player</span>
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div>
                <Label htmlFor="name" className="text-xs uppercase tracking-wider text-muted-foreground">Full Name</Label>
                <Input id="name" value={name} onChange={e => setName(e.target.value)} placeholder="Enter your name" className="mt-1.5 bg-secondary border-border" />
              </div>
            )}
            <div>
              <Label htmlFor="email" className="text-xs uppercase tracking-wider text-muted-foreground">Email</Label>
              <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@team.com" className="mt-1.5 bg-secondary border-border" />
            </div>
            <div>
              <Label htmlFor="password" className="text-xs uppercase tracking-wider text-muted-foreground">Password</Label>
              <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className="mt-1.5 bg-secondary border-border" />
            </div>
            {error && (
              <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
                {error}
              </div>
            )}
            <Button 
              type="submit" 
              disabled={loading}
              className="w-full gradient-primary text-primary-foreground uppercase tracking-wider text-sm h-11 font-medium disabled:opacity-50"
            >
              {loading ? "Loading..." : mode === "login" ? "Sign In" : "Create Account"}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground mt-6">
            {mode === "login" ? "Don't have an account? " : "Already have an account? "}
            <button onClick={() => setMode(mode === "login" ? "signup" : "login")} className="text-primary hover:underline">
              {mode === "login" ? "Sign up" : "Sign in"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
