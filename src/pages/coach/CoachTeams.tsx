import React, { useState } from "react";
import { useTeams } from "@/hooks/useTeams";
import { usePlayers } from "@/hooks/usePlayers";
import { useFeedback } from "@/hooks/useFeedback";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Copy, Users, Check, Pencil, Trash2, Save, X, MessageSquare } from "lucide-react";

type FeedbackType = 'tactical' | 'motivational' | 'corrective' | 'praise';

const FEEDBACK_TYPES: { value: FeedbackType; label: string; color: string }[] = [
  { value: 'praise',       label: 'Praise',      color: 'bg-green-100 text-green-700 border-green-200' },
  { value: 'motivational', label: 'Motivation',   color: 'bg-blue-100 text-blue-700 border-blue-200' },
  { value: 'tactical',     label: 'Tactical',     color: 'bg-purple-100 text-purple-700 border-purple-200' },
  { value: 'corrective',   label: 'Corrective',   color: 'bg-amber-100 text-amber-700 border-amber-200' },
];

const POSITIONS = ['PG', 'SG', 'SF', 'PF', 'C'];

// ── Roster Panel ──────────────────────────────────────────────────────────────

const RosterPanel = ({ team }: { team: any }) => {
  const { players, isLoading, updatePlayer, deletePlayer } = usePlayers(team.id);
  const { createFeedback } = useFeedback();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{ jersey_number: string; position: string }>({
    jersey_number: '',
    position: '',
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedbackPlayerId, setFeedbackPlayerId] = useState<string | null>(null);
  const [feedbackContent, setFeedbackContent] = useState('');
  const [feedbackType, setFeedbackType] = useState<FeedbackType>('praise');
  const [sendingFeedback, setSendingFeedback] = useState(false);

  const openFeedback = (playerId: string) => {
    setFeedbackPlayerId(playerId);
    setFeedbackContent('');
    setFeedbackType('praise');
    setEditingId(null);
    setConfirmDeleteId(null);
  };

  const sendFeedback = async () => {
    if (!feedbackPlayerId || !feedbackContent.trim()) return;
    setSendingFeedback(true);
    try {
      await createFeedback.mutateAsync({
        playerId: feedbackPlayerId,
        content: feedbackContent.trim(),
        type: feedbackType,
      });
      toast.success('Feedback sent');
      setFeedbackPlayerId(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to send feedback');
    } finally {
      setSendingFeedback(false);
    }
  };

  const startEdit = (player: any) => {
    setEditingId(player.id);
    setConfirmDeleteId(null);
    setEditForm({
      jersey_number: player.jersey_number != null ? String(player.jersey_number) : '',
      position: player.position ?? '',
    });
  };

  const saveEdit = async () => {
    if (!editingId) return;
    try {
      await updatePlayer.mutateAsync({
        playerId: editingId,
        updates: {
          jersey_number: editForm.jersey_number !== '' ? Number(editForm.jersey_number) : null,
          position: editForm.position || null,
        },
      });
      toast.success('Player updated');
      setEditingId(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to update player');
    }
  };

  const handleDelete = async (playerId: string) => {
    try {
      await deletePlayer.mutateAsync(playerId);
      toast.success('Player removed from team');
      setConfirmDeleteId(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to remove player');
    }
  };

  return (
    <div className="glass-panel overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-heading font-semibold">{team.name}</h2>
          {!isLoading && (
            <span className="text-muted-foreground text-sm">— {players?.length ?? 0} players</span>
          )}
        </div>
        <div className="text-xs text-muted-foreground">
          Share code{' '}
          <span className="font-mono font-bold text-foreground">{team.code}</span>{' '}
          for players to join
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : !players || players.length === 0 ? (
        <div className="px-5 py-12 text-center text-sm text-muted-foreground">
          No players yet. Share the code{' '}
          <span className="font-mono font-bold text-foreground">{team.code}</span>{' '}
          for players to join.
        </div>
      ) : (
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-xs uppercase tracking-wider text-muted-foreground font-medium px-5 py-3">#</th>
              <th className="text-left text-xs uppercase tracking-wider text-muted-foreground font-medium px-5 py-3">Player</th>
              <th className="text-left text-xs uppercase tracking-wider text-muted-foreground font-medium px-5 py-3">Position</th>
              <th className="text-left text-xs uppercase tracking-wider text-muted-foreground font-medium px-5 py-3 hidden sm:table-cell">Email</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody>
            {players.map((player: any) => {
              const isEditing = editingId === player.id;
              const isDeleting = confirmDeleteId === player.id;

              return (
                <React.Fragment key={player.id}>
                <tr className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                  {/* Jersey # */}
                  <td className="px-5 py-3">
                    {isEditing ? (
                      <input
                        type="number"
                        min={0}
                        max={99}
                        value={editForm.jersey_number}
                        onChange={e => setEditForm(prev => ({ ...prev, jersey_number: e.target.value }))}
                        className="w-14 text-center border border-border rounded px-2 py-1 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-primary"
                        placeholder="—"
                      />
                    ) : (
                      <span className="font-mono font-bold text-sm">
                        {player.jersey_number != null ? `#${player.jersey_number}` : '—'}
                      </span>
                    )}
                  </td>

                  {/* Name */}
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center font-bold text-primary text-xs flex-shrink-0">
                        {player.user?.name?.[0]?.toUpperCase() ?? '?'}
                      </div>
                      <span className="font-medium text-sm">{player.user?.name ?? 'Unknown'}</span>
                    </div>
                  </td>

                  {/* Position */}
                  <td className="px-5 py-3">
                    {isEditing ? (
                      <select
                        value={editForm.position}
                        onChange={e => setEditForm(prev => ({ ...prev, position: e.target.value }))}
                        className="border border-border rounded px-2 py-1 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-primary"
                      >
                        <option value="">None</option>
                        {POSITIONS.map(p => <option key={p} value={p}>{p}</option>)}
                      </select>
                    ) : (
                      <span className="text-sm text-muted-foreground">{player.position ?? '—'}</span>
                    )}
                  </td>

                  {/* Email */}
                  <td className="px-5 py-3 text-sm text-muted-foreground hidden sm:table-cell">
                    {player.user?.email ?? '—'}
                  </td>

                  {/* Actions */}
                  <td className="px-5 py-3 text-right">
                    {isEditing ? (
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={saveEdit}
                          disabled={updatePlayer.isPending}
                          className="flex items-center gap-1 text-xs font-medium text-primary hover:underline disabled:opacity-50"
                        >
                          <Save className="h-3.5 w-3.5" /> Save
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="text-xs text-muted-foreground hover:text-foreground"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : isDeleting ? (
                      <div className="flex items-center justify-end gap-2">
                        <span className="text-xs text-muted-foreground">Remove?</span>
                        <button
                          onClick={() => handleDelete(player.id)}
                          disabled={deletePlayer.isPending}
                          className="text-xs text-red-600 font-medium hover:text-red-700 disabled:opacity-50"
                        >
                          Yes
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-xs text-muted-foreground hover:text-foreground"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => feedbackPlayerId === player.id ? setFeedbackPlayerId(null) : openFeedback(player.id)}
                          className={`p-1.5 rounded transition-colors ${feedbackPlayerId === player.id ? 'bg-primary/10 text-primary' : 'hover:bg-muted text-muted-foreground hover:text-foreground'}`}
                          title="Send feedback"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => startEdit(player)}
                          className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                          title="Edit player"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => { setConfirmDeleteId(player.id); setEditingId(null); }}
                          className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors"
                          title="Remove player"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
                {/* Feedback form row */}
                {feedbackPlayerId === player.id && (
                  <tr>
                    <td colSpan={5} className="px-5 pb-4">
                      <div className="bg-muted/30 border border-border rounded-lg p-4 space-y-3">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                          Send feedback to {player.user?.name}
                        </p>
                        {/* Type selector */}
                        <div className="flex flex-wrap gap-2">
                          {FEEDBACK_TYPES.map(ft => (
                            <button
                              key={ft.value}
                              onClick={() => setFeedbackType(ft.value)}
                              className={`text-xs px-3 py-1 rounded-full border font-medium transition-colors ${
                                feedbackType === ft.value ? ft.color : 'border-border text-muted-foreground hover:bg-muted'
                              }`}
                            >
                              {ft.label}
                            </button>
                          ))}
                        </div>
                        {/* Content */}
                        <textarea
                          value={feedbackContent}
                          onChange={e => setFeedbackContent(e.target.value)}
                          placeholder="Write your feedback..."
                          rows={3}
                          className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background resize-none focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => setFeedbackPlayerId(null)}
                            className="text-xs text-muted-foreground hover:text-foreground px-3 py-1.5 rounded border border-border"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={sendFeedback}
                            disabled={sendingFeedback || !feedbackContent.trim()}
                            className="flex items-center gap-1.5 text-xs font-medium gradient-primary text-primary-foreground px-4 py-1.5 rounded disabled:opacity-50"
                          >
                            {sendingFeedback ? <Loader2 className="h-3 w-3 animate-spin" /> : <MessageSquare className="h-3 w-3" />}
                            {sendingFeedback ? 'Sending...' : 'Send Feedback'}
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
};

// ── Main component ────────────────────────────────────────────────────────────

const CoachTeams = () => {
  const { teams, isLoading, createTeam } = useTeams();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleCreateTeam = async () => {
    if (!teamName.trim()) {
      toast.error("Please enter a team name");
      return;
    }
    setIsCreating(true);
    try {
      await createTeam.mutateAsync(teamName.trim());
      toast.success("Team created successfully!");
      setTeamName("");
      setIsDialogOpen(false);
    } catch (error: any) {
      toast.error(error.message || "Failed to create team");
    } finally {
      setIsCreating(false);
    }
  };

  const copyCode = (code: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast.success("Team code copied!");
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const selectedTeam = teams?.find(t => t.id === selectedTeamId) ?? null;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-heading font-bold">Teams</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage your teams and rosters.</p>
        </div>
        <div className="glass-panel p-12 text-center">
          <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
          <p className="text-muted-foreground mt-4">Loading teams...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold">Teams</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage your teams and rosters.</p>
        </div>
        <Button
          onClick={() => setIsDialogOpen(true)}
          className="gradient-primary text-primary-foreground px-5 py-2.5 rounded-lg text-sm font-medium uppercase tracking-wider hover:opacity-90 transition-opacity"
        >
          Create Team
        </Button>
      </div>

      {/* Team selector chips */}
      {teams && teams.length === 0 ? (
        <div className="glass-panel p-12 text-center">
          <p className="text-muted-foreground">No teams yet. Create your first team to get started.</p>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          {teams?.map(team => (
            <button
              key={team.id}
              onClick={() => setSelectedTeamId(selectedTeamId === team.id ? null : team.id)}
              className={`glass-panel px-5 py-4 text-left transition-all hover-lift ${
                selectedTeamId === team.id ? 'ring-2 ring-primary' : ''
              }`}
            >
              <div className="font-heading font-semibold">{team.name}</div>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-xs text-muted-foreground">Code:</span>
                <span className="font-mono text-xs font-bold">{team.code}</span>
                <button
                  onClick={e => copyCode(team.code, e)}
                  className="hover:opacity-70 transition-opacity"
                  title="Copy team code"
                >
                  {copiedCode === team.code
                    ? <Check className="h-3 w-3 text-green-500" />
                    : <Copy className="h-3 w-3 text-muted-foreground" />
                  }
                </button>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Roster panel */}
      {selectedTeam && <RosterPanel team={selectedTeam} />}

      {/* Create team dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="glass-panel border-border">
          <DialogHeader>
            <DialogTitle>Create New Team</DialogTitle>
            <DialogDescription>
              Enter a name for your new team. Players can join using the team code.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="team-name" className="text-xs uppercase tracking-wider text-muted-foreground">
                Team Name
              </Label>
              <Input
                id="team-name"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g., Varsity Basketball"
                className="mt-1.5 bg-secondary border-border"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isCreating) handleCreateTeam();
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => { setIsDialogOpen(false); setTeamName(""); }}
              disabled={isCreating}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateTeam}
              disabled={isCreating || !teamName.trim()}
              className="gradient-primary text-primary-foreground"
            >
              {isCreating ? (
                <><Loader2 className="h-4 w-4 animate-spin mr-2" />Creating...</>
              ) : (
                "Create Team"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CoachTeams;
