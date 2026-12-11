import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { sessionsService } from '@/services/sessions';
import { teamsService } from '@/services/teams';
import { supabase } from '@/lib/supabase';
import { Session, Team } from '@/types/database';
import { Trash2 } from 'lucide-react';

const CoachSessions = () => {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<(Session & { teamName?: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const [allSessions, allTeams] = await Promise.all([
          sessionsService.getSessionsByCoach(user.id),
          teamsService.getTeamsByCoach(user.id),
        ]);

        const teamsById: Record<string, Team> = {};
        allTeams.forEach(t => { teamsById[t.id] = t; });

        setSessions(allSessions.map(s => ({
          ...s,
          teamName: teamsById[s.team_id]?.name,
        })));
      } catch (err) {
        console.error('Failed to load sessions:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleDelete = async (id: string) => {
    setDeleting(true);
    try {
      await sessionsService.deleteSession(id);
      setSessions(prev => prev.filter(s => s.id !== id));
    } catch (err) {
      console.error('Failed to delete session:', err);
    } finally {
      setDeleting(false);
      setConfirmDeleteId(null);
    }
  };

  const formatScore = (s: Session) => {
    if (s.type !== 'game' || s.score_home == null || s.score_away == null) return null;
    return `${s.score_home}–${s.score_away}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold">Sessions</h1>
          <p className="text-muted-foreground text-sm mt-1">Review past games and practices.</p>
        </div>
        <button
          onClick={() => navigate('/coach/video-analysis')}
          className="gradient-primary text-primary-foreground px-5 py-2.5 rounded-lg text-sm font-medium uppercase tracking-wider"
        >
          Upload Recording
        </button>
      </div>

      <div className="glass-panel overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-xs uppercase tracking-wider text-muted-foreground font-medium px-5 py-3">Type</th>
              <th className="text-left text-xs uppercase tracking-wider text-muted-foreground font-medium px-5 py-3">Date</th>
              <th className="text-left text-xs uppercase tracking-wider text-muted-foreground font-medium px-5 py-3 hidden md:table-cell">Team</th>
              <th className="text-left text-xs uppercase tracking-wider text-muted-foreground font-medium px-5 py-3 hidden md:table-cell">Opponent</th>
              <th className="text-left text-xs uppercase tracking-wider text-muted-foreground font-medium px-5 py-3 hidden sm:table-cell">Score</th>
              <th className="text-right text-xs uppercase tracking-wider text-muted-foreground font-medium px-5 py-3">Duration</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-muted-foreground text-sm">
                  Loading sessions...
                </td>
              </tr>
            ) : sessions.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-muted-foreground text-sm">
                  No sessions yet. Upload a recording to get started.
                </td>
              </tr>
            ) : (
              sessions.map(s => (
                <tr key={s.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${s.type === 'game' ? 'bg-accent' : 'bg-primary'}`} />
                      <span className="text-sm font-medium capitalize">{s.type}</span>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-sm text-muted-foreground">{s.date}</td>
                  <td className="px-5 py-4 text-sm text-muted-foreground hidden md:table-cell">{s.teamName ?? '—'}</td>
                  <td className="px-5 py-4 text-sm text-muted-foreground hidden md:table-cell">{s.opponent_name ?? '—'}</td>
                  <td className="px-5 py-4 text-sm font-mono hidden sm:table-cell">{formatScore(s) ?? '—'}</td>
                  <td className="px-5 py-4 text-right text-sm text-muted-foreground">
                    {s.duration_minutes > 0 ? `${s.duration_minutes} min` : '—'}
                  </td>
                  <td className="px-5 py-4 text-right">
                    {confirmDeleteId === s.id ? (
                      <div className="flex items-center justify-end gap-2">
                        <span className="text-xs text-muted-foreground">Delete?</span>
                        <button
                          onClick={() => handleDelete(s.id)}
                          disabled={deleting}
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
                      <button
                        onClick={() => setConfirmDeleteId(s.id)}
                        className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors"
                        title="Delete session"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CoachSessions;
