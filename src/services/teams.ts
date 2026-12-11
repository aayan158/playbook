import { supabase } from '@/lib/supabase';
import { Team } from '@/types/database';

export const teamsService = {
  async getTeamsByCoach(coachId: string) {
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .eq('coach_id', coachId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return data as Team[];
  },

  async getTeamById(teamId: string) {
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .eq('id', teamId)
      .single();

    if (error) {
      throw error;
    }

    return data as Team;
  },

  async createTeam(coachId: string, name: string) {
    // Generate a unique 6-character alphanumeric code
    const generateCode = () => {
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return code;
    };

    // Try to create team with a unique code (retry if code exists)
    let attempts = 0;
    let code = generateCode();
    let data;
    let error;

    while (attempts < 10) {
      const result = await supabase
        .from('teams')
        .insert({
          coach_id: coachId,
          name,
          code: code,
        })
        .select()
        .single();

      data = result.data;
      error = result.error;

      // If error is due to duplicate code, try again
      if (error && error.code === '23505') { // Unique violation
        code = generateCode();
        attempts++;
        continue;
      }

      // If no error or different error, break
      break;
    }

    if (error) {
      throw error;
    }

    return data as Team;
  },

  async getTeamByCode(code: string) {
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .eq('code', code.toUpperCase())
      .single();

    if (error) {
      throw error;
    }

    return data as Team;
  },

  async updateTeam(teamId: string, updates: Partial<Team>) {
    const { data, error } = await supabase
      .from('teams')
      .update(updates)
      .eq('id', teamId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Team;
  },

  async deleteTeam(teamId: string) {
    const { error } = await supabase
      .from('teams')
      .delete()
      .eq('id', teamId);

    if (error) {
      throw error;
    }
  },
};
