import { supabase } from '@/lib/supabase';
import { Recording } from '@/types/database';

export const recordingsService = {
  async getRecordingsByTeam(teamId: string) {
    const { data, error } = await supabase
      .from('recordings')
      .select('*')
      .eq('team_id', teamId)
      .order('timestamp', { ascending: false });

    if (error) {
      throw error;
    }

    return data as Recording[];
  },

  async getRecordingsByCoach(coachId: string) {
    const { data, error } = await supabase
      .from('recordings')
      .select('*')
      .eq('coach_id', coachId)
      .order('timestamp', { ascending: false });

    if (error) {
      throw error;
    }

    return data as Recording[];
  },

  async getRecordingById(recordingId: string) {
    const { data, error } = await supabase
      .from('recordings')
      .select('*')
      .eq('id', recordingId)
      .single();

    if (error) {
      throw error;
    }

    return data as Recording;
  },

  async createRecording(recording: Omit<Recording, 'id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
      .from('recordings')
      .insert(recording)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Recording;
  },

  async updateRecording(recordingId: string, updates: Partial<Recording>) {
    const { data, error } = await supabase
      .from('recordings')
      .update(updates)
      .eq('id', recordingId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Recording;
  },

  async deleteRecording(recordingId: string) {
    const { error } = await supabase
      .from('recordings')
      .delete()
      .eq('id', recordingId);

    if (error) {
      throw error;
    }
  },
};
