-- Fix: Allow coaches and players to view user profiles of team members
-- Run this in your Supabase SQL Editor

-- Create helper functions to avoid RLS recursion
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

-- Add policy for coaches to view user profiles of players on their teams
CREATE POLICY "Coaches can view user profiles of players on their teams"
  ON public.users FOR SELECT
  USING (public.is_player_on_coach_team(users.id, auth.uid()));

-- Add policy for players to view user profiles of teammates
CREATE POLICY "Players can view user profiles of teammates"
  ON public.users FOR SELECT
  USING (public.are_teammates(users.id, auth.uid()));
