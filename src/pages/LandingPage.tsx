import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import playbookLogo from "@/assets/playbook-logo.png";

const LandingPage = () => {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Nav */}
      <nav className="w-full z-50 glass-panel border-b border-[hsl(var(--glass-border))]">
        <div className="container mx-auto flex items-center justify-between h-16 px-6">
          <div className="flex items-center gap-2">
            <img src={playbookLogo} alt="Playbook" className="h-8 invert" />
          </div>
          <div className="flex items-center gap-3">
            <Link to="/auth">
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">LOG IN</Button>
            </Link>
            <Link to="/auth?mode=signup">
              <Button size="sm" className="gradient-primary text-primary-foreground font-medium uppercase tracking-wider text-xs px-6">SIGN UP</Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center py-12 px-6">
        <div className="max-w-md w-full text-center space-y-8">
          {/* Logo/Image */}
          <div className="flex justify-center">
            <img src={playbookLogo} alt="Playbook" className="h-24 invert" />
          </div>

          {/* Title */}
          <h1 className="text-4xl md:text-5xl font-heading font-bold tracking-tight">
            Playbook
          </h1>

          {/* Description */}
          <p className="text-muted-foreground text-lg">
            AI-powered coaching intelligence for better player development.
          </p>

          {/* Auth Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link to="/auth">
              <Button size="lg" variant="outline" className="w-full sm:w-auto min-w-[140px]">
                Log In
              </Button>
            </Link>
            <Link to="/auth?mode=signup">
              <Button size="lg" className="gradient-primary text-primary-foreground w-full sm:w-auto min-w-[140px]">
                Sign Up
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
};

export default LandingPage;
