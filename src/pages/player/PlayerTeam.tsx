import { useState, useEffect } from "react";
import { Users, Megaphone, Loader2, UserPlus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePlayers } from "@/hooks/usePlayers";
import { playersService } from "@/services/players";
import { teamsService } from "@/services/teams";
import { announcementsService } from "@/services/announcements";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const PlayerTeam = () => {
  const { user } = useAuth();
  const [player, setPlayer] = useState<any>(null);
  const [team, setTeam] = useState<any>(null);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [roster, setRoster] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isJoinDialogOpen, setIsJoinDialogOpen] = useState(false);
  const [teamCode, setTeamCode] = useState("");
  const [jerseyNumber, setJerseyNumber] = useState<string>("");
  const [position, setPosition] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const { joinTeamByCode } = usePlayers();

  useEffect(() => {
    const loadData = async () => {
      if (!user?.id) return;

      setLoading(true);
      try {
        // Get player record
        try {
          const playerData = await playersService.getPlayerByUserId(user.id);
          setPlayer(playerData);

          if (playerData.team_id) {
            // Get team info
            const teamData = await teamsService.getTeamById(playerData.team_id);
            setTeam(teamData);

            // Get announcements
            const announcementsData = await announcementsService.getAnnouncementsByTeam(teamData.id);
            setAnnouncements(announcementsData);

            // Get roster
            const rosterData = await playersService.getPlayersByTeam(teamData.id);
            setRoster(rosterData);
          }
        } catch (error) {
          // Player not on a team yet
          console.log("Player not on a team");
        }
      } catch (error: any) {
        toast.error(error.message || "Failed to load team data");
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [user]);

  const handleJoinTeam = async () => {
    if (!user?.id) return;

    if (!teamCode.trim()) {
      toast.error("Please enter a team code");
      return;
    }

    setIsJoining(true);
    try {
      await joinTeamByCode.mutateAsync({
        userId: user.id,
        teamCode: teamCode.trim().toUpperCase(),
        jerseyNumber: jerseyNumber ? parseInt(jerseyNumber) : null,
        position: position.trim() || null,
      });

      toast.success("Successfully joined team!");
      setIsJoinDialogOpen(false);
      setTeamCode("");
      setJerseyNumber("");
      setPosition("");

      // Reload data
      const playerData = await playersService.getPlayerByUserId(user.id);
      setPlayer(playerData);
      if (playerData.team_id) {
        const teamData = await teamsService.getTeamById(playerData.team_id);
        setTeam(teamData);
        const announcementsData = await announcementsService.getAnnouncementsByTeam(teamData.id);
        setAnnouncements(announcementsData);
        const rosterData = await playersService.getPlayersByTeam(teamData.id);
        setRoster(rosterData);
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to join team");
    } finally {
      setIsJoining(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-heading font-bold">Team Info</h1>
          <p className="text-muted-foreground text-sm mt-1">Loading...</p>
        </div>
        <div className="glass-panel p-12 text-center">
          <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
        </div>
      </div>
    );
  }

  // If player is not on a team, show join dialog
  if (!player || !player.team_id) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-heading font-bold">Team Info</h1>
          <p className="text-muted-foreground text-sm mt-1">Join a team to get started</p>
        </div>

        <div className="glass-panel p-12 text-center">
          <UserPlus className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="font-heading font-semibold text-lg mb-2">Not on a team yet</h3>
          <p className="text-muted-foreground mb-6">
            Get a team code from your coach and join your team to see announcements, roster, and more.
          </p>
          <Button
            onClick={() => setIsJoinDialogOpen(true)}
            className="gradient-primary text-primary-foreground"
          >
            Join Team
          </Button>
        </div>

        <Dialog open={isJoinDialogOpen} onOpenChange={setIsJoinDialogOpen}>
          <DialogContent className="glass-panel border-border">
            <DialogHeader>
              <DialogTitle>Join Team</DialogTitle>
              <DialogDescription>
                Enter the team code provided by your coach, along with your jersey number and position.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <Label htmlFor="team-code" className="text-xs uppercase tracking-wider text-muted-foreground">
                  Team Code
                </Label>
                <Input
                  id="team-code"
                  value={teamCode}
                  onChange={(e) => setTeamCode(e.target.value.toUpperCase())}
                  placeholder="ABC123"
                  className="mt-1.5 bg-secondary border-border font-mono"
                  maxLength={6}
                />
              </div>
              <div>
                <Label htmlFor="jersey-number" className="text-xs uppercase tracking-wider text-muted-foreground">
                  Jersey Number (Optional)
                </Label>
                <Input
                  id="jersey-number"
                  type="number"
                  value={jerseyNumber}
                  onChange={(e) => setJerseyNumber(e.target.value)}
                  placeholder="e.g., 23"
                  className="mt-1.5 bg-secondary border-border"
                  min="0"
                  max="99"
                />
              </div>
              <div>
                <Label htmlFor="position" className="text-xs uppercase tracking-wider text-muted-foreground">
                  Position (Optional)
                </Label>
                <Input
                  id="position"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="e.g., Point Guard, Forward"
                  className="mt-1.5 bg-secondary border-border"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setIsJoinDialogOpen(false);
                  setTeamCode("");
                  setJerseyNumber("");
                  setPosition("");
                }}
                disabled={isJoining}
              >
                Cancel
              </Button>
              <Button
                onClick={handleJoinTeam}
                disabled={isJoining || !teamCode.trim()}
                className="gradient-primary text-primary-foreground"
              >
                {isJoining ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Joining...
                  </>
                ) : (
                  "Join Team"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // Player is on a team, show team info
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">Team Info</h1>
        <p className="text-muted-foreground text-sm mt-1">{team?.name || "Your Team"}</p>
      </div>

      {/* Announcements */}
      <div className="glass-panel p-6">
        <div className="flex items-center gap-2 mb-4">
          <Megaphone className="h-4 w-4 text-primary" />
          <h3 className="font-heading font-semibold">Recent Announcements</h3>
        </div>
        <div className="space-y-3">
          {announcements.length === 0 ? (
            <p className="text-sm text-muted-foreground">No announcements yet</p>
          ) : (
            announcements.map((announcement) => (
              <div key={announcement.id} className="p-3 rounded-lg bg-secondary/50">
                <h4 className="font-semibold text-sm mb-1">{announcement.title}</h4>
                <p className="text-sm text-muted-foreground mb-2">{announcement.content}</p>
                <span className="text-xs text-muted-foreground">
                  {new Date(announcement.created_at).toLocaleDateString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Roster */}
      <div className="glass-panel p-6">
        <div className="flex items-center gap-2 mb-4">
          <Users className="h-4 w-4 text-accent" />
          <h3 className="font-heading font-semibold">Roster</h3>
        </div>
        <div className="space-y-2">
          {roster.length === 0 ? (
            <p className="text-sm text-muted-foreground">No roster information yet</p>
          ) : (
            roster.map((p) => (
              <div key={p.id} className="flex items-center gap-4 p-3 rounded-lg hover:bg-secondary/50 transition-colors">
                <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center font-mono text-sm font-bold text-muted-foreground">
                  {p.jersey_number || "?"}
                </div>
                <span className="text-sm font-medium flex-1">{p.user?.name || "Unknown"}</span>
                {p.position && (
                  <span className="text-xs text-muted-foreground font-mono">{p.position}</span>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default PlayerTeam;
