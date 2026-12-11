import { useState, useEffect, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid, Legend,
} from 'recharts';
import { Star, Plus, ChevronDown, ChevronUp, Save, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { sessionsService } from '@/services/sessions';
import { playersService, PlayerWithUser } from '@/services/players';
import { teamsService } from '@/services/teams';
import { statsService, parseGameStats, avgStats, GameStats, DEFAULT_GAME_STATS } from '@/services/stats';
import { Session, PlayerStats, Team } from '@/types/database';

// ── Types ─────────────────────────────────────────────────────────────────────

interface PlayerAvg {
  player: PlayerWithUser;
  games: number;
  avg: GameStats;
  total: GameStats;
}

const STAT_KEYS: (keyof GameStats)[] = ['pts', 'reb', 'ast', 'stl', 'blk', 'to', 'min'];
const STAT_LABELS: Record<keyof GameStats, string> = {
  pts: 'PTS', reb: 'REB', ast: 'AST', stl: 'STL', blk: 'BLK', to: 'TO', min: 'MIN',
};

const STAR_KEY = 'playbook_star_player_id';

// ── Component ─────────────────────────────────────────────────────────────────

const CoachStats = () => {
  const [tab, setTab] = useState<'overview' | 'games'>('overview');

  // Data
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [sessions, setSessions] = useState<Session[]>([]);
  const [players, setPlayers] = useState<PlayerWithUser[]>([]);
  const [allStats, setAllStats] = useState<PlayerStats[]>([]);
  const [loading, setLoading] = useState(true);

  // Star player
  const [starredPlayerId, setStarredPlayerId] = useState<string>(
    () => localStorage.getItem(STAR_KEY) ?? ''
  );

  // Stat entry
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [statForm, setStatForm] = useState<Record<string, GameStats>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Load teams → pick first team
  useEffect(() => {
    const load = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const coachTeams = await teamsService.getTeamsByCoach(user.id);
        setTeams(coachTeams);
        if (coachTeams.length > 0) setSelectedTeamId(coachTeams[0].id);
      } catch (err) {
        console.error(err);
      }
    };
    load();
  }, []);

  // Load sessions + players + stats when team changes
  useEffect(() => {
    if (!selectedTeamId) return;
    const load = async () => {
      setLoading(true);
      try {
        const [teamSessions, teamPlayers] = await Promise.all([
          sessionsService.getSessionsByTeam(selectedTeamId),
          playersService.getPlayersByTeam(selectedTeamId),
        ]);
        setSessions(teamSessions);
        setPlayers(teamPlayers);

        const gameSessions = teamSessions.filter(s => s.type === 'game');
        const stats = await statsService.getStatsForSessions(gameSessions.map(s => s.id));
        setAllStats(stats);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [selectedTeamId]);

  // ── Derived data ──────────────────────────────────────────────────────────

  const gameSessions = sessions
    .filter(s => s.type === 'game')
    .sort((a, b) => a.date.localeCompare(b.date));

  // Map: sessionId → playerId → stats
  const statsMap = new Map<string, Map<string, PlayerStats>>();
  for (const stat of allStats) {
    if (!statsMap.has(stat.session_id)) statsMap.set(stat.session_id, new Map());
    statsMap.get(stat.session_id)!.set(stat.player_id, stat);
  }

  // Player season averages
  const playerAvgs: PlayerAvg[] = players.map(player => {
    const playerStatsList = allStats
      .filter(s => s.player_id === player.id)
      .map(s => parseGameStats(s.notes));
    return {
      player,
      games: playerStatsList.length,
      avg: avgStats(playerStatsList),
      total: playerStatsList.reduce(
        (acc, s) => ({
          pts: acc.pts + s.pts, reb: acc.reb + s.reb, ast: acc.ast + s.ast,
          stl: acc.stl + s.stl, blk: acc.blk + s.blk, to: acc.to + s.to, min: acc.min + s.min,
        }),
        { ...DEFAULT_GAME_STATS }
      ),
    };
  }).sort((a, b) => b.avg.pts - a.avg.pts);

  // Game-by-game chart data
  const gameChartData = gameSessions.map(s => {
    const sessionStats = allStats.filter(st => st.session_id === s.id);
    const teamPts = sessionStats.reduce((sum, st) => sum + parseGameStats(st.notes).pts, 0);
    return {
      game: s.opponent_name ? `vs ${s.opponent_name}` : s.date,
      'Team PTS': teamPts,
      'Opp PTS': (s as any).score_away ?? null,
    };
  });

  // Player comparison chart (top 8 by avg pts)
  const playerChartData = playerAvgs.slice(0, 8).map(pa => ({
    name: pa.player.user.name.split(' ')[0],
    PTS: pa.avg.pts,
    REB: pa.avg.reb,
    AST: pa.avg.ast,
  }));

  const starredPlayer = playerAvgs.find(pa => pa.player.id === starredPlayerId);
  const topScorer = playerAvgs[0] ?? null;

  // ── Handlers ──────────────────────────────────────────────────────────────

  const toggleStar = useCallback((playerId: string) => {
    const next = starredPlayerId === playerId ? '' : playerId;
    setStarredPlayerId(next);
    if (next) localStorage.setItem(STAR_KEY, next);
    else localStorage.removeItem(STAR_KEY);
  }, [starredPlayerId]);

  const openStatEntry = useCallback((sessionId: string) => {
    if (expandedSessionId === sessionId) {
      setExpandedSessionId(null);
      return;
    }
    setExpandedSessionId(sessionId);
    setSaveError('');
    // Pre-fill form with existing stats
    const prefill: Record<string, GameStats> = {};
    for (const player of players) {
      const existing = statsMap.get(sessionId)?.get(player.id);
      prefill[player.id] = existing ? parseGameStats(existing.notes) : { ...DEFAULT_GAME_STATS };
    }
    setStatForm(prefill);
  }, [expandedSessionId, players, statsMap]);

  const updateStatCell = useCallback((playerId: string, key: keyof GameStats, value: string) => {
    const num = Math.max(0, Number(value) || 0);
    setStatForm(prev => ({
      ...prev,
      [playerId]: { ...prev[playerId], [key]: num },
    }));
  }, []);

  const saveStats = useCallback(async () => {
    if (!expandedSessionId) return;
    setSaving(true);
    setSaveError('');
    try {
      await Promise.all(
        players.map(player =>
          statsService.upsertPlayerStat(player.id, expandedSessionId, statForm[player.id] ?? DEFAULT_GAME_STATS)
        )
      );
      // Refresh stats
      const gameSess = sessions.filter(s => s.type === 'game');
      const fresh = await statsService.getStatsForSessions(gameSess.map(s => s.id));
      setAllStats(fresh);
      setExpandedSessionId(null);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save stats.');
    } finally {
      setSaving(false);
    }
  }, [expandedSessionId, players, statForm, sessions]);

  // ── Render helpers ────────────────────────────────────────────────────────

  const tooltipStyle = {
    contentStyle: {
      background: 'hsl(0,0%,10%)',
      border: '1px solid hsl(0,0%,18%)',
      borderRadius: '8px',
      fontSize: '12px',
    },
  };

  const StatBadge = ({ label, value }: { label: string; value: number | string }) => (
    <div className="text-center">
      <div className="text-xl font-bold text-foreground">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );

  const PlayerCard = ({ pa, showStar = false }: { pa: PlayerAvg; showStar?: boolean }) => (
    <div className={`glass-panel p-4 relative ${showStar ? 'border border-yellow-400/50' : ''}`}>
      {showStar && (
        <div className="absolute top-3 right-3 flex items-center gap-1 text-yellow-500 text-xs font-semibold">
          <Star className="h-3 w-3 fill-yellow-500" /> Star Player
        </div>
      )}
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center font-bold text-primary text-sm">
          {pa.player.jersey_number != null ? `#${pa.player.jersey_number}` : pa.player.user.name[0]}
        </div>
        <div>
          <div className="font-semibold text-sm">{pa.player.user.name}</div>
          <div className="text-xs text-muted-foreground">{pa.player.position ?? 'No position'} · {pa.games} {pa.games === 1 ? 'game' : 'games'}</div>
        </div>
        <button
          onClick={() => toggleStar(pa.player.id)}
          className="ml-auto p-1.5 rounded-full hover:bg-yellow-50 transition-colors"
          title={starredPlayerId === pa.player.id ? 'Remove star' : 'Star this player'}
        >
          <Star className={`h-4 w-4 ${starredPlayerId === pa.player.id ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground'}`} />
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2 border-t border-border pt-3">
        <StatBadge label="PTS" value={pa.avg.pts} />
        <StatBadge label="REB" value={pa.avg.reb} />
        <StatBadge label="AST" value={pa.avg.ast} />
        <StatBadge label="STL" value={pa.avg.stl} />
      </div>
    </div>
  );

  // ── Main render ───────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold">Stats</h1>
          <p className="text-muted-foreground text-sm mt-1">Basketball analytics and box scores.</p>
        </div>
        <div className="flex items-center gap-3">
          {teams.length > 1 && (
            <select
              value={selectedTeamId}
              onChange={e => setSelectedTeamId(e.target.value)}
              className="border border-border rounded-md px-3 py-2 text-sm bg-background"
            >
              {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
          <button
            onClick={() => { setTab('games'); }}
            className="gradient-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium uppercase tracking-wider flex items-center gap-2"
          >
            <Plus className="h-4 w-4" /> Log Game Stats
          </button>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 border-b border-border">
        {(['overview', 'games'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize transition-colors border-b-2 -mb-px ${
              tab === t ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {t === 'overview' ? 'Overview' : `Games (${gameSessions.length})`}
          </button>
        ))}
      </div>

      {loading && (
        <div className="text-center py-16 text-muted-foreground text-sm">Loading stats...</div>
      )}

      {!loading && (
        <>
          {/* ── OVERVIEW ── */}
          {tab === 'overview' && (
            <div className="space-y-6">
              {/* Summary cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="glass-panel p-4 text-center">
                  <div className="text-2xl font-bold">{gameSessions.length}</div>
                  <div className="text-xs text-muted-foreground">Games Played</div>
                </div>
                <div className="glass-panel p-4 text-center">
                  <div className="text-2xl font-bold">
                    {topScorer ? topScorer.avg.pts : '—'}
                  </div>
                  <div className="text-xs text-muted-foreground">Top Scorer Avg</div>
                </div>
                <div className="glass-panel p-4 text-center">
                  <div className="text-2xl font-bold">{players.length}</div>
                  <div className="text-xs text-muted-foreground">Players</div>
                </div>
                <div className="glass-panel p-4 text-center">
                  <div className="text-2xl font-bold">
                    {gameSessions.filter(s => (s as any).score_home != null && (s as any).score_home > ((s as any).score_away ?? 0)).length}
                  </div>
                  <div className="text-xs text-muted-foreground">Wins</div>
                </div>
              </div>

              {/* Star player */}
              {(starredPlayer ?? topScorer) && (
                <div>
                  <h3 className="font-heading font-semibold mb-3 flex items-center gap-2">
                    <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                    {starredPlayer ? 'Star Player' : 'Top Scorer'}
                  </h3>
                  <div className="max-w-md">
                    <PlayerCard pa={(starredPlayer ?? topScorer)!} showStar />
                  </div>
                </div>
              )}

              {/* Charts */}
              <div className="grid lg:grid-cols-2 gap-6">
                <div className="glass-panel p-6">
                  <h3 className="font-heading font-semibold mb-4">Team Scoring by Game</h3>
                  {gameChartData.length === 0 ? (
                    <div className="flex items-center justify-center h-[220px] text-muted-foreground text-sm">
                      Log game stats to see scoring trends
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={gameChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(0,0%,18%)" />
                        <XAxis dataKey="game" stroke="hsl(0,0%,40%)" fontSize={11} tickLine={false} axisLine={false} />
                        <YAxis stroke="hsl(0,0%,40%)" fontSize={11} tickLine={false} axisLine={false} />
                        <Tooltip {...tooltipStyle} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="Team PTS" fill="hsl(217,91%,53%)" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Opp PTS" fill="hsl(0,0%,35%)" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>

                <div className="glass-panel p-6">
                  <h3 className="font-heading font-semibold mb-4">Player Avg Stats</h3>
                  {playerChartData.length === 0 ? (
                    <div className="flex items-center justify-center h-[220px] text-muted-foreground text-sm">
                      No player stats logged yet
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={playerChartData} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(0,0%,18%)" horizontal={false} />
                        <XAxis type="number" stroke="hsl(0,0%,40%)" fontSize={11} tickLine={false} axisLine={false} />
                        <YAxis type="category" dataKey="name" stroke="hsl(0,0%,40%)" fontSize={11} tickLine={false} axisLine={false} width={55} />
                        <Tooltip {...tooltipStyle} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="PTS" fill="hsl(217,91%,53%)" radius={[0, 4, 4, 0]} />
                        <Bar dataKey="REB" fill="hsl(187,82%,53%)" radius={[0, 4, 4, 0]} />
                        <Bar dataKey="AST" fill="hsl(142,71%,45%)" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              {/* Points trend line */}
              {gameChartData.length >= 2 && (
                <div className="glass-panel p-6">
                  <h3 className="font-heading font-semibold mb-4">Scoring Trend</h3>
                  <ResponsiveContainer width="100%" height={180}>
                    <LineChart data={gameChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(0,0%,18%)" />
                      <XAxis dataKey="game" stroke="hsl(0,0%,40%)" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis stroke="hsl(0,0%,40%)" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip {...tooltipStyle} />
                      <Line type="monotone" dataKey="Team PTS" stroke="hsl(217,91%,53%)" strokeWidth={2} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}

          {/* ── GAMES ── */}
          {tab === 'games' && (
            <div className="space-y-3">
              {gameSessions.length === 0 && (
                <div className="glass-panel p-8 text-center text-muted-foreground text-sm">
                  No games yet. Sessions with type "game" will appear here.
                </div>
              )}
              {gameSessions.map(session => {
                const isOpen = expandedSessionId === session.id;
                const sessionStatsMap = statsMap.get(session.id);
                const hasStats = sessionStatsMap && sessionStatsMap.size > 0;
                const teamPts = hasStats
                  ? [...sessionStatsMap!.values()].reduce((s, st) => s + parseGameStats(st.notes).pts, 0)
                  : null;

                return (
                  <div key={session.id} className="glass-panel overflow-hidden">
                    {/* Game row header */}
                    <div className="flex items-center justify-between px-5 py-4">
                      <div className="flex items-center gap-4">
                        <div>
                          <div className="font-semibold text-sm">
                            {(session as any).opponent_name
                              ? `vs ${(session as any).opponent_name}`
                              : 'Game'}
                          </div>
                          <div className="text-xs text-muted-foreground">{session.date}</div>
                        </div>
                        {((session as any).score_home != null) && (
                          <span className="font-mono text-sm font-bold px-3 py-1 rounded-full bg-muted">
                            {(session as any).score_home} – {(session as any).score_away}
                          </span>
                        )}
                        {hasStats && teamPts !== null && (
                          <span className="text-xs text-muted-foreground">
                            Team: {teamPts} pts logged
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => openStatEntry(session.id)}
                        className="flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                      >
                        {hasStats ? 'Edit Stats' : 'Log Stats'}
                        {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>
                    </div>

                    {/* Stat entry form */}
                    {isOpen && (
                      <div className="border-t border-border">
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-border bg-muted/30">
                                <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider w-40">Player</th>
                                {STAT_KEYS.map(k => (
                                  <th key={k} className="px-2 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider text-center w-14">
                                    {STAT_LABELS[k]}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {players.length === 0 ? (
                                <tr>
                                  <td colSpan={8} className="px-4 py-6 text-center text-muted-foreground text-xs">
                                    No players on this team yet.
                                  </td>
                                </tr>
                              ) : (
                                players.map(player => (
                                  <tr key={player.id} className="border-b border-border/40 hover:bg-muted/20">
                                    <td className="px-4 py-2">
                                      <div className="flex items-center gap-2">
                                        <button onClick={() => toggleStar(player.id)}>
                                          <Star className={`h-3.5 w-3.5 ${starredPlayerId === player.id ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground/40'}`} />
                                        </button>
                                        <div>
                                          <div className="font-medium text-xs">{player.user.name}</div>
                                          {player.jersey_number != null && (
                                            <div className="text-xs text-muted-foreground">#{player.jersey_number}</div>
                                          )}
                                        </div>
                                      </div>
                                    </td>
                                    {STAT_KEYS.map(k => (
                                      <td key={k} className="px-1 py-2 text-center">
                                        <input
                                          type="number"
                                          min={0}
                                          value={statForm[player.id]?.[k] ?? 0}
                                          onChange={e => updateStatCell(player.id, k, e.target.value)}
                                          className="w-12 text-center text-sm border border-border rounded px-1 py-0.5 bg-background focus:outline-none focus:ring-1 focus:ring-primary"
                                        />
                                      </td>
                                    ))}
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                        <div className="flex items-center justify-between px-4 py-3 bg-muted/10">
                          {saveError && <p className="text-xs text-red-500">{saveError}</p>}
                          <div className="flex gap-2 ml-auto">
                            <button
                              onClick={() => setExpandedSessionId(null)}
                              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground px-3 py-1.5 rounded border border-border"
                            >
                              <X className="h-3 w-3" /> Cancel
                            </button>
                            <button
                              onClick={saveStats}
                              disabled={saving || players.length === 0}
                              className="flex items-center gap-1.5 text-xs font-medium gradient-primary text-primary-foreground px-4 py-1.5 rounded disabled:opacity-50"
                            >
                              <Save className="h-3 w-3" />
                              {saving ? 'Saving...' : 'Save Stats'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

        </>
      )}
    </div>
  );
};

export default CoachStats;
