import { supabase } from '@/lib/supabase';
import { PlayerStats } from '@/types/database';

// Basketball box-score stats stored as JSON in player_stats.notes
export interface GameStats {
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  to: number;
  min: number;
}

export const DEFAULT_GAME_STATS: GameStats = { pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, to: 0, min: 0 };

export function parseGameStats(notes: string | null): GameStats {
  if (!notes) return { ...DEFAULT_GAME_STATS };
  try {
    const parsed = JSON.parse(notes);
    return {
      pts: Number(parsed.pts) || 0,
      reb: Number(parsed.reb) || 0,
      ast: Number(parsed.ast) || 0,
      stl: Number(parsed.stl) || 0,
      blk: Number(parsed.blk) || 0,
      to: Number(parsed.to) || 0,
      min: Number(parsed.min) || 0,
    };
  } catch {
    return { ...DEFAULT_GAME_STATS };
  }
}

export function avgStats(statsList: GameStats[]): GameStats {
  if (!statsList.length) return { ...DEFAULT_GAME_STATS };
  const totals = statsList.reduce(
    (acc, s) => ({
      pts: acc.pts + s.pts,
      reb: acc.reb + s.reb,
      ast: acc.ast + s.ast,
      stl: acc.stl + s.stl,
      blk: acc.blk + s.blk,
      to: acc.to + s.to,
      min: acc.min + s.min,
    }),
    { ...DEFAULT_GAME_STATS }
  );
  const n = statsList.length;
  return {
    pts: Math.round((totals.pts / n) * 10) / 10,
    reb: Math.round((totals.reb / n) * 10) / 10,
    ast: Math.round((totals.ast / n) * 10) / 10,
    stl: Math.round((totals.stl / n) * 10) / 10,
    blk: Math.round((totals.blk / n) * 10) / 10,
    to: Math.round((totals.to / n) * 10) / 10,
    min: Math.round((totals.min / n) * 10) / 10,
  };
}

export const statsService = {
  async getStatsByPlayer(playerId: string) {
    const { data, error } = await supabase
      .from('player_stats')
      .select(`*, session:sessions(id, type, date, team_id)`)
      .eq('player_id', playerId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  },

  async getStatsBySession(sessionId: string) {
    const { data, error } = await supabase
      .from('player_stats')
      .select(`*, player:players!inner(id, user:users(name, email))`)
      .eq('session_id', sessionId)
      .order('score', { ascending: false });
    if (error) throw error;
    return data;
  },

  async getStatsForSessions(sessionIds: string[]): Promise<PlayerStats[]> {
    if (!sessionIds.length) return [];
    const { data, error } = await supabase
      .from('player_stats')
      .select('*')
      .in('session_id', sessionIds);
    if (error) throw error;
    return (data as PlayerStats[]) ?? [];
  },

  async upsertPlayerStat(
    playerId: string,
    sessionId: string,
    gameStats: GameStats
  ): Promise<PlayerStats> {
    const notes = JSON.stringify(gameStats);
    const score = gameStats.pts;

    const { data: existing } = await supabase
      .from('player_stats')
      .select('id')
      .eq('player_id', playerId)
      .eq('session_id', sessionId)
      .maybeSingle();

    if (existing) {
      const { data, error } = await supabase
        .from('player_stats')
        .update({ score, notes })
        .eq('id', existing.id)
        .select()
        .single();
      if (error) throw error;
      return data as PlayerStats;
    } else {
      const { data, error } = await supabase
        .from('player_stats')
        .insert({ player_id: playerId, session_id: sessionId, score, notes })
        .select()
        .single();
      if (error) throw error;
      return data as PlayerStats;
    }
  },

  async createStat(stat: Omit<PlayerStats, 'id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
      .from('player_stats')
      .insert(stat)
      .select()
      .single();
    if (error) throw error;
    return data as PlayerStats;
  },

  async updateStat(statId: string, updates: Partial<PlayerStats>) {
    const { data, error } = await supabase
      .from('player_stats')
      .update(updates)
      .eq('id', statId)
      .select()
      .single();
    if (error) throw error;
    return data as PlayerStats;
  },

  async deleteStat(statId: string) {
    const { error } = await supabase.from('player_stats').delete().eq('id', statId);
    if (error) throw error;
  },
};
