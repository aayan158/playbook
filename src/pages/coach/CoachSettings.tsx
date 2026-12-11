import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { authService } from "@/services/auth";
import { toast } from "sonner";

const CoachSettings = () => {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setEmail(user.email || "");
    }
  }, [user]);

  const handleSave = async () => {
    if (!user) return;
    
    setLoading(true);
    try {
      const { error } = await authService.updateProfile(user.id, { name, email });
      if (error) {
        throw error;
      }
      toast.success("Profile updated successfully!");
      // Refresh user data
      window.location.reload();
    } catch (error: any) {
      toast.error(error.message || "Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your account and preferences.</p>
      </div>

      <div className="max-w-2xl space-y-6">
        <div className="glass-panel p-6">
          <h3 className="font-heading font-semibold mb-4">Profile</h3>
          <div className="space-y-4">
            <div>
              <label className="text-xs uppercase tracking-wider text-muted-foreground block mb-1.5">Name</label>
              <input 
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-secondary border border-border rounded-lg px-4 py-2.5 text-sm outline-none focus:border-primary transition-colors" 
              />
            </div>
            <div>
              <label className="text-xs uppercase tracking-wider text-muted-foreground block mb-1.5">Email</label>
              <input 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                className="w-full bg-secondary border border-border rounded-lg px-4 py-2.5 text-sm outline-none focus:border-primary transition-colors" 
              />
            </div>
          </div>
        </div>

        <div className="glass-panel p-6">
          <h3 className="font-heading font-semibold mb-4">Notifications</h3>
          <div className="space-y-3">
            {["Session analysis complete", "Player milestone reached", "Weekly summary report"].map(item => (
              <div key={item} className="flex items-center justify-between">
                <span className="text-sm">{item}</span>
                <div className="w-10 h-6 bg-primary rounded-full relative cursor-pointer">
                  <div className="absolute right-0.5 top-0.5 w-5 h-5 bg-primary-foreground rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <button 
          onClick={handleSave}
          disabled={loading}
          className="gradient-primary text-primary-foreground px-6 py-2.5 rounded-lg text-sm font-medium uppercase tracking-wider disabled:opacity-50"
        >
          {loading ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </div>
  );
};
export default CoachSettings;
