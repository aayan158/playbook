import { supabase } from '@/lib/supabase';
import { Feedback } from '@/types/database';

export interface FeedbackWithRelations extends Feedback {
  player?: {
    id: string;
    user: {
      name: string;
      email: string;
    };
  };
  session?: {
    id: string;
    type: string;
    date: string;
  };
}

export const feedbackService = {
  async getFeedbackByPlayer(playerId: string) {
    const { data, error } = await supabase
      .from('feedback')
      .select(`
        *,
        player:players!inner(
          id,
          user:users(name, email)
        ),
        session:sessions(id, type, date)
      `)
      .eq('player_id', playerId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return data as FeedbackWithRelations[];
  },

  async getFeedbackBySession(sessionId: string) {
    const { data, error } = await supabase
      .from('feedback')
      .select(`
        *,
        player:players!inner(
          id,
          user:users(name, email)
        )
      `)
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return data as FeedbackWithRelations[];
  },

  async getFeedbackByCoach(coachId: string) {
    const { data, error } = await supabase
      .from('feedback')
      .select(`
        *,
        player:players!inner(
          id,
          user:users(name, email)
        ),
        session:sessions(id, type, date)
      `)
      .eq('coach_id', coachId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return data as FeedbackWithRelations[];
  },

  async createFeedback(feedback: Omit<Feedback, 'id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
      .from('feedback')
      .insert(feedback)
      .select(`
        *,
        player:players!inner(
          id,
          user:users(name, email)
        ),
        session:sessions(id, type, date)
      `)
      .single();

    if (error) {
      throw error;
    }

    return data as FeedbackWithRelations;
  },

  async updateFeedback(feedbackId: string, updates: Partial<Feedback>) {
    const { data, error } = await supabase
      .from('feedback')
      .update(updates)
      .eq('id', feedbackId)
      .select(`
        *,
        player:players!inner(
          id,
          user:users(name, email)
        ),
        session:sessions(id, type, date)
      `)
      .single();

    if (error) {
      throw error;
    }

    return data as FeedbackWithRelations;
  },

  async deleteFeedback(feedbackId: string) {
    const { error } = await supabase
      .from('feedback')
      .delete()
      .eq('id', feedbackId);

    if (error) {
      throw error;
    }
  },
};
