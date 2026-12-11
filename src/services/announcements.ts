import { supabase } from '@/lib/supabase';
import { Announcement } from '@/types/database';

export const announcementsService = {
  async getAnnouncementsByTeam(teamId: string) {
    const { data, error } = await supabase
      .from('announcements')
      .select('*')
      .eq('team_id', teamId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return data as Announcement[];
  },

  async getAnnouncementsByCoach(coachId: string) {
    const { data, error } = await supabase
      .from('announcements')
      .select('*')
      .eq('coach_id', coachId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return data as Announcement[];
  },

  async createAnnouncement(announcement: Omit<Announcement, 'id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
      .from('announcements')
      .insert(announcement)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Announcement;
  },

  async updateAnnouncement(announcementId: string, updates: Partial<Announcement>) {
    const { data, error } = await supabase
      .from('announcements')
      .update(updates)
      .eq('id', announcementId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Announcement;
  },

  async deleteAnnouncement(announcementId: string) {
    const { error } = await supabase
      .from('announcements')
      .delete()
      .eq('id', announcementId);

    if (error) {
      throw error;
    }
  },
};
