-- Add recordings table and policies
-- Run this in your Supabase SQL Editor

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

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_recordings_team_id ON public.recordings(team_id);
CREATE INDEX IF NOT EXISTS idx_recordings_coach_id ON public.recordings(coach_id);
CREATE INDEX IF NOT EXISTS idx_recordings_session_id ON public.recordings(session_id);
CREATE INDEX IF NOT EXISTS idx_recordings_timestamp ON public.recordings(timestamp);

-- Add updated_at trigger
CREATE TRIGGER update_recordings_updated_at BEFORE UPDATE ON public.recordings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Enable RLS
ALTER TABLE public.recordings ENABLE ROW LEVEL SECURITY;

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
