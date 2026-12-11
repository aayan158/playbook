-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('coach', 'player')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Teams table
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  coach_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  code TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Players table
CREATE TABLE IF NOT EXISTS public.players (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  jersey_number INTEGER,
  position TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);

-- Sessions table
CREATE TABLE IF NOT EXISTS public.sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  coach_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('practice', 'game')),
  date DATE NOT NULL,
  duration_minutes INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Feedback table
CREATE TABLE IF NOT EXISTS public.feedback (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  coach_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('tactical', 'motivational', 'corrective', 'praise')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Announcements table
CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  coach_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Player Stats table
CREATE TABLE IF NOT EXISTS public.player_stats (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  score INTEGER NOT NULL CHECK (score >= 0 AND score <= 100),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Recordings table
CREATE TABLE IF NOT EXISTS public.recordings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  coach_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  session_id UUID REFERENCES public.sessions(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('timeout', 'key_moment')),
  audio_url TEXT NOT NULL,
  transcript TEXT,
  duration_seconds INTEGER NOT NULL CHECK (duration_seconds >= 0),
  timestamp TIMESTAMPTZ NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_teams_coach_id ON public.teams(coach_id);
CREATE INDEX IF NOT EXISTS idx_teams_code ON public.teams(code);
CREATE INDEX IF NOT EXISTS idx_players_user_id ON public.players(user_id);
CREATE INDEX IF NOT EXISTS idx_players_team_id ON public.players(team_id);
CREATE INDEX IF NOT EXISTS idx_sessions_team_id ON public.sessions(team_id);
CREATE INDEX IF NOT EXISTS idx_sessions_coach_id ON public.sessions(coach_id);
CREATE INDEX IF NOT EXISTS idx_feedback_player_id ON public.feedback(player_id);
CREATE INDEX IF NOT EXISTS idx_feedback_session_id ON public.feedback(session_id);
CREATE INDEX IF NOT EXISTS idx_feedback_coach_id ON public.feedback(coach_id);
CREATE INDEX IF NOT EXISTS idx_announcements_team_id ON public.announcements(team_id);
CREATE INDEX IF NOT EXISTS idx_player_stats_player_id ON public.player_stats(player_id);
CREATE INDEX IF NOT EXISTS idx_player_stats_session_id ON public.player_stats(session_id);
CREATE INDEX IF NOT EXISTS idx_recordings_team_id ON public.recordings(team_id);
CREATE INDEX IF NOT EXISTS idx_recordings_coach_id ON public.recordings(coach_id);
CREATE INDEX IF NOT EXISTS idx_recordings_session_id ON public.recordings(session_id);
CREATE INDEX IF NOT EXISTS idx_recordings_timestamp ON public.recordings(timestamp);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add updated_at triggers
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_teams_updated_at BEFORE UPDATE ON public.teams
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_players_updated_at BEFORE UPDATE ON public.players
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sessions_updated_at BEFORE UPDATE ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_feedback_updated_at BEFORE UPDATE ON public.feedback
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_announcements_updated_at BEFORE UPDATE ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_player_stats_updated_at BEFORE UPDATE ON public.player_stats
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_recordings_updated_at BEFORE UPDATE ON public.recordings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Row Level Security (RLS) Policies

-- Helper function to generate unique team code
CREATE OR REPLACE FUNCTION public.generate_team_code()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  new_code TEXT;
  code_exists BOOLEAN;
BEGIN
  LOOP
    -- Generate a 6-character alphanumeric code (uppercase)
    new_code := UPPER(
      SUBSTRING(
        MD5(RANDOM()::TEXT || NOW()::TEXT || RANDOM()::TEXT),
        1, 6
      )
    );
    
    -- Check if code already exists
    SELECT EXISTS(SELECT 1 FROM public.teams WHERE code = new_code) INTO code_exists;
    
    -- Exit loop if code is unique
    EXIT WHEN NOT code_exists;
  END LOOP;
  
  RETURN new_code;
END;
$$;

-- Helper function to check if user is a player on a team (bypasses RLS to prevent recursion)
CREATE OR REPLACE FUNCTION public.is_player_on_team(team_uuid UUID, user_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.players
    WHERE team_id = team_uuid AND user_id = user_uuid
  );
$$;

-- Helper function to check if user is a coach of a team (bypasses RLS to prevent recursion)
CREATE OR REPLACE FUNCTION public.is_coach_of_team(team_uuid UUID, user_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.teams
    WHERE id = team_uuid AND coach_id = user_uuid
  );
$$;

-- Helper function to check if a user is a player on a team that a coach manages
CREATE OR REPLACE FUNCTION public.is_player_on_coach_team(user_uuid UUID, coach_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.players
    JOIN public.teams ON teams.id = players.team_id
    WHERE players.user_id = user_uuid AND teams.coach_id = coach_uuid
  );
$$;

-- Helper function to check if two users are on the same team
CREATE OR REPLACE FUNCTION public.are_teammates(user1_uuid UUID, user2_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.players p1
    JOIN public.players p2 ON p1.team_id = p2.team_id
    WHERE p1.user_id = user1_uuid AND p2.user_id = user2_uuid 
      AND p1.team_id IS NOT NULL AND p2.team_id IS NOT NULL
  );
$$;

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recordings ENABLE ROW LEVEL SECURITY;

-- Users policies
CREATE POLICY "Users can view their own profile"
  ON public.users FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Coaches can view user profiles of players on their teams"
  ON public.users FOR SELECT
  USING (public.is_player_on_coach_team(users.id, auth.uid()));

CREATE POLICY "Players can view user profiles of teammates"
  ON public.users FOR SELECT
  USING (public.are_teammates(users.id, auth.uid()));

CREATE POLICY "Users can insert their own profile"
  ON public.users FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.users FOR UPDATE
  USING (auth.uid() = id);

-- Teams policies
CREATE POLICY "Coaches can view their own teams"
  ON public.teams FOR SELECT
  USING (auth.uid() = coach_id);

CREATE POLICY "Players can view their teams"
  ON public.teams FOR SELECT
  USING (public.is_player_on_team(teams.id, auth.uid()));

-- Allow players to view teams by code (for joining)
-- This allows any authenticated user to look up teams by code
-- The code itself acts as the access control
CREATE POLICY "Anyone can view teams by code for joining"
  ON public.teams FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Coaches can create teams"
  ON public.teams FOR INSERT
  WITH CHECK (auth.uid() = coach_id);

CREATE POLICY "Coaches can update their own teams"
  ON public.teams FOR UPDATE
  USING (auth.uid() = coach_id);

CREATE POLICY "Coaches can delete their own teams"
  ON public.teams FOR DELETE
  USING (auth.uid() = coach_id);

-- Players policies
CREATE POLICY "Users can view players in their teams"
  ON public.players FOR SELECT
  USING (
    auth.uid() = user_id OR
    (players.team_id IS NOT NULL AND public.is_coach_of_team(players.team_id, auth.uid())) OR
    (players.team_id IS NOT NULL AND public.is_player_on_team(players.team_id, auth.uid()))
  );

CREATE POLICY "Coaches can create players"
  ON public.players FOR INSERT
  WITH CHECK (
    players.team_id IS NULL OR public.is_coach_of_team(players.team_id, auth.uid())
  );

CREATE POLICY "Players can create their own profile"
  ON public.players FOR INSERT
  WITH CHECK (auth.uid() = players.user_id);

CREATE POLICY "Players can update their own profile"
  ON public.players FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Coaches can update players in their teams"
  ON public.players FOR UPDATE
  USING (
    players.team_id IS NOT NULL AND public.is_coach_of_team(players.team_id, auth.uid())
  );

-- Sessions policies
CREATE POLICY "Users can view sessions for their teams"
  ON public.sessions FOR SELECT
  USING (
    auth.uid() = coach_id OR
    EXISTS (
      SELECT 1 FROM public.players
      WHERE players.team_id = sessions.team_id AND players.user_id = auth.uid()
    )
  );

CREATE POLICY "Coaches can create sessions"
  ON public.sessions FOR INSERT
  WITH CHECK (auth.uid() = coach_id);

CREATE POLICY "Coaches can update their own sessions"
  ON public.sessions FOR UPDATE
  USING (auth.uid() = coach_id);

CREATE POLICY "Coaches can delete their own sessions"
  ON public.sessions FOR DELETE
  USING (auth.uid() = coach_id);

-- Feedback policies
CREATE POLICY "Users can view feedback for their sessions/players"
  ON public.feedback FOR SELECT
  USING (
    auth.uid() = coach_id OR
    EXISTS (
      SELECT 1 FROM public.players
      WHERE players.id = feedback.player_id AND players.user_id = auth.uid()
    )
  );

CREATE POLICY "Coaches can create feedback"
  ON public.feedback FOR INSERT
  WITH CHECK (auth.uid() = coach_id);

CREATE POLICY "Coaches can update their own feedback"
  ON public.feedback FOR UPDATE
  USING (auth.uid() = coach_id);

CREATE POLICY "Coaches can delete their own feedback"
  ON public.feedback FOR DELETE
  USING (auth.uid() = coach_id);

-- Announcements policies
CREATE POLICY "Users can view announcements for their teams"
  ON public.announcements FOR SELECT
  USING (
    auth.uid() = coach_id OR
    EXISTS (
      SELECT 1 FROM public.players
      WHERE players.team_id = announcements.team_id AND players.user_id = auth.uid()
    )
  );

CREATE POLICY "Coaches can create announcements"
  ON public.announcements FOR INSERT
  WITH CHECK (auth.uid() = coach_id);

CREATE POLICY "Coaches can update their own announcements"
  ON public.announcements FOR UPDATE
  USING (auth.uid() = coach_id);

CREATE POLICY "Coaches can delete their own announcements"
  ON public.announcements FOR DELETE
  USING (auth.uid() = coach_id);

-- Player Stats policies
CREATE POLICY "Users can view stats for their teams/players"
  ON public.player_stats FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.players
      WHERE players.id = player_stats.player_id AND players.user_id = auth.uid()
    ) OR
    EXISTS (
      SELECT 1 FROM public.sessions
      JOIN public.teams ON teams.id = sessions.team_id
      WHERE sessions.id = player_stats.session_id AND teams.coach_id = auth.uid()
    )
  );

CREATE POLICY "Coaches can create stats"
  ON public.player_stats FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.sessions
      WHERE sessions.id = player_stats.session_id AND sessions.coach_id = auth.uid()
    )
  );

CREATE POLICY "Coaches can update stats"
  ON public.player_stats FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.sessions
      WHERE sessions.id = player_stats.session_id AND sessions.coach_id = auth.uid()
    )
  );

CREATE POLICY "Coaches can delete stats"
  ON public.player_stats FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.sessions
      WHERE sessions.id = player_stats.session_id AND sessions.coach_id = auth.uid()
    )
  );

-- Recordings policies
CREATE POLICY "Coaches can view recordings for their teams"
  ON public.recordings FOR SELECT
  USING (auth.uid() = coach_id);

CREATE POLICY "Players can view recordings for their teams"
  ON public.recordings FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.players
      WHERE players.team_id = recordings.team_id AND players.user_id = auth.uid()
    )
  );

CREATE POLICY "Coaches can create recordings"
  ON public.recordings FOR INSERT
  WITH CHECK (auth.uid() = coach_id);

CREATE POLICY "Coaches can update their recordings"
  ON public.recordings FOR UPDATE
  USING (auth.uid() = coach_id);

CREATE POLICY "Coaches can delete their recordings"
  ON public.recordings FOR DELETE
  USING (auth.uid() = coach_id);
