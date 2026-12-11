import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { playersService } from "@/services/players";
import { authService } from "@/services/auth";
import { toast } from "sonner";

const PlayerSettings = () => {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [jerseyNumber, setJerseyNumber] = useState<number | null>(null);
  const [position, setPosition] = useState("");
  const [loading, setLoading] = useState(false);
  const [playerId, setPlayerId] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setEmail(user.email || "");
      
      // Fetch player-specific data
      const fetchPlayerData = async () => {
        try {
          const player = await playersService.getPlayerByUserId(user.id);
          setPlayerId(player.id);
          setJerseyNumber(player.jersey_number);
          setPosition(player.position || "");
        } catch (error) {
          // Player record doesn't exist yet, that's okay
          console.log("No player record found");
        }
      };
      
      fetchPlayerData();
    }
  }, [user]);

  const handleSave = async () => {
    if (!user) return;
    
    setLoading(true);
    try {
      // Update user profile
      const { error: userError } = await authService.updateProfile(user.id, { name, email });
      if (userError) {
        throw userError;
      }

      // Update or create player record
      if (playerId) {
        await playersService.updatePlayer(playerId, {
          jersey_number: jerseyNumber,
          position: position || null,
        });
      } else {
        // Create player record if it doesn't exist
        await playersService.createPlayer(user.id, null, jerseyNumber, position || null);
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
        <p className="text-muted-foreground text-sm mt-1">Manage your profile and preferences.</p>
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
                className="w-full bg-secondary border border-border rounded-lg px-4 py-2.5 text-sm outline-none focus:border-accent transition-colors" 
              />
            </div>
            <div>
              <label className="text-xs uppercase tracking-wider text-muted-foreground block mb-1.5">Email</label>
              <input 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                className="w-full bg-secondary border border-border rounded-lg px-4 py-2.5 text-sm outline-none focus:border-accent transition-colors" 
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs uppercase tracking-wider text-muted-foreground block mb-1.5">Jersey Number</label>
                <input 
                  value={jerseyNumber || ""}
                  onChange={(e) => setJerseyNumber(e.target.value ? parseInt(e.target.value) : null)}
                  type="number"
                  className="w-full bg-secondary border border-border rounded-lg px-4 py-2.5 text-sm outline-none focus:border-accent transition-colors font-mono" 
                />
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider text-muted-foreground block mb-1.5">Position</label>
                <input 
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  className="w-full bg-secondary border border-border rounded-lg px-4 py-2.5 text-sm outline-none focus:border-accent transition-colors" 
                />
              </div>
            </div>
          </div>
        </div>

        <div className="glass-panel p-6">
          <h3 className="font-heading font-semibold mb-4">Notifications</h3>
          <div className="space-y-3">
            {["New coach feedback", "Team announcements", "AI training suggestions"].map(item => (
              <div key={item} className="flex items-center justify-between">
                <span className="text-sm">{item}</span>
                <div className="w-10 h-6 bg-accent rounded-full relative cursor-pointer">
                  <div className="absolute right-0.5 top-0.5 w-5 h-5 bg-accent-foreground rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <button 
          onClick={handleSave}
          disabled={loading}
          className="bg-accent text-accent-foreground px-6 py-2.5 rounded-lg text-sm font-medium uppercase tracking-wider hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {loading ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </div>
  );
};
export default PlayerSettings;
