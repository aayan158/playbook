import { supabase } from '@/lib/supabase';
import { Player, User } from '@/types/database';

export interface PlayerWithUser extends Player {
  user: User;
}

export const playersService = {
  async getPlayersByTeam(teamId: string) {
    const { data, error } = await supabase
      .from('players')
      .select(`
        *,
        user:users(*)
      `)
      .eq('team_id', teamId)
      .order('jersey_number', { ascending: true, nullsFirst: false });

    if (error) {
      throw error;
    }

    return data as PlayerWithUser[];
  },

  async getPlayersByCoach(coachId: string) {
    // Get all teams for this coach, then get players
    const { data: teams, error: teamsError } = await supabase
      .from('teams')
      .select('id')
      .eq('coach_id', coachId);

    if (teamsError) {
      throw teamsError;
    }

    const teamIds = teams?.map(t => t.id) || [];

    if (teamIds.length === 0) {
      return [];
    }

    const { data, error } = await supabase
      .from('players')
      .select(`
        *,
        user:users(*)
      `)
      .in('team_id', teamIds)
      .order('jersey_number', { ascending: true, nullsFirst: false });

    if (error) {
      throw error;
    }

    return data as PlayerWithUser[];
  },

  async getPlayerById(playerId: string) {
    const { data, error } = await supabase
      .from('players')
      .select(`
        *,
        user:users(*)
      `)
      .eq('id', playerId)
      .single();

    if (error) {
      throw error;
    }

    return data as PlayerWithUser;
  },

  async getPlayerByUserId(userId: string) {
    const { data, error } = await supabase
      .from('players')
      .select(`
        *,
        user:users(*)
      `)
      .eq('user_id', userId)
      .single();

    if (error) {
      throw error;
    }

    return data as PlayerWithUser;
  },

  async createPlayer(userId: string, teamId: string | null, jerseyNumber: number | null, position: string | null) {
    const { data, error } = await supabase
      .from('players')
      .insert({
        user_id: userId,
        team_id: teamId,
        jersey_number: jerseyNumber,
        position,
      })
      .select(`
        *,
        user:users(*)
      `)
      .single();

    if (error) {
      throw error;
    }

    return data as PlayerWithUser;
  },

  async updatePlayer(playerId: string, updates: Partial<Player>) {
    const { data, error } = await supabase
      .from('players')
      .update(updates)
      .eq('id', playerId)
      .select(`
        *,
        user:users(*)
      `)
      .single();

    if (error) {
      throw error;
    }

    return data as PlayerWithUser;
  },

  async deletePlayer(playerId: string) {
    const { error } = await supabase
      .from('players')
      .delete()
      .eq('id', playerId);

    if (error) {
      throw error;
    }
  },

  async joinTeamByCode(userId: string, teamCode: string, jerseyNumber: number | null, position: string | null) {
    // First, get the team by code
    const { data: team, error: teamError } = await supabase
      .from('teams')
      .select('id')
      .eq('code', teamCode.toUpperCase())
      .maybeSingle();

    // Check for actual errors (not just "not found")
    if (teamError) {
      console.error('Error fetching team by code:', teamError);
      throw new Error(`Failed to find team: ${teamError.message}`);
    }

    // Check if team was found
    if (!team) {
      throw new Error('Invalid team code. Please check the code and try again.');
    }

    // Check if player already exists
    const { data: existingPlayer } = await supabase
      .from('players')
      .select('id, team_id')
      .eq('user_id', userId)
      .single();

    if (existingPlayer) {
      // Update existing player to join the new team
      const { data, error } = await supabase
        .from('players')
        .update({
          team_id: team.id,
          jersey_number: jerseyNumber,
          position,
        })
        .eq('id', existingPlayer.id)
        .select(`
          *,
          user:users(*)
        `)
        .single();

      if (error) {
        throw error;
      }

      return data as PlayerWithUser;
    } else {
      // Create new player record
      return this.createPlayer(userId, team.id, jerseyNumber, position);
    }
  },
};
