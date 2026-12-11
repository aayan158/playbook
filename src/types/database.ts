// Database types for Supabase

export type UserRole = 'coach' | 'player';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Team {
  id: string;
  name: string;
  coach_id: string;
  code: string;
  created_at: string;
  updated_at: string;
}

export interface Player {
  id: string;
  user_id: string;
  team_id: string | null;
  jersey_number: number | null;
  position: string | null;
  created_at: string;
  updated_at: string;
}

export interface Session {
  id: string;
  team_id: string;
  coach_id: string;
  type: 'practice' | 'game';
  date: string;
  duration_minutes: number;
  opponent_name?: string | null;
  score_home?: number | null;
  score_away?: number | null;
  created_at: string;
  updated_at: string;
}

export interface Feedback {
  id: string;
  session_id: string | null;
  player_id: string;
  coach_id: string;
  content: string;
  type: 'tactical' | 'motivational' | 'corrective' | 'praise';
  created_at: string;
  updated_at: string;
}

export interface Announcement {
  id: string;
  team_id: string;
  coach_id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface PlayerStats {
  id: string;
  player_id: string;
  session_id: string;
  score: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Recording {
  id: string;
  team_id: string;
  coach_id: string;
  session_id: string | null;
  type: 'timeout' | 'key_moment';
  audio_url: string;
  transcript: string | null;
  duration_seconds: number;
  timestamp: string;
  metadata: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}

// Database schema helpers
export interface Database {
  public: {
    Tables: {
      users: {
        Row: User;
        Insert: Omit<User, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<User, 'id' | 'created_at'>>;
      };
      teams: {
        Row: Team;
        Insert: Omit<Team, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Team, 'id' | 'created_at'>>;
      };
      players: {
        Row: Player;
        Insert: Omit<Player, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Player, 'id' | 'created_at'>>;
      };
      sessions: {
        Row: Session;
        Insert: Omit<Session, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Session, 'id' | 'created_at'>>;
      };
      feedback: {
        Row: Feedback;
        Insert: Omit<Feedback, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Feedback, 'id' | 'created_at'>>;
      };
      announcements: {
        Row: Announcement;
        Insert: Omit<Announcement, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Announcement, 'id' | 'created_at'>>;
      };
      player_stats: {
        Row: PlayerStats;
        Insert: Omit<PlayerStats, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<PlayerStats, 'id' | 'created_at'>>;
      };
      recordings: {
        Row: Recording;
        Insert: Omit<Recording, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Recording, 'id' | 'created_at'>>;
      };
    };
  };
}
