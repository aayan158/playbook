import { supabase } from '@/lib/supabase';
import { Session } from '@/types/database';

export const sessionsService = {
  async getSessionsByTeam(teamId: string) {
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .eq('team_id', teamId)
      .order('date', { ascending: false });

    if (error) {
      throw error;
    }

    return data as Session[];
  },

  async getSessionsByCoach(coachId: string) {
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .eq('coach_id', coachId)
      .order('date', { ascending: false });

    if (error) {
      throw error;
    }

    return data as Session[];
  },

  async getSessionById(sessionId: string) {
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .eq('id', sessionId)
      .single();

    if (error) {
      throw error;
    }

    return data as Session;
  },

  async createSession(session: Omit<Session, 'id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
      .from('sessions')
      .insert(session)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Session;
  },

  async updateSession(sessionId: string, updates: Partial<Session>) {
    const { data, error } = await supabase
      .from('sessions')
      .update(updates)
      .eq('id', sessionId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Session;
  },

  async deleteSession(sessionId: string) {
    const { error } = await supabase
      .from('sessions')
      .delete()
      .eq('id', sessionId);

    if (error) {
      throw error;
    }
  },
};
