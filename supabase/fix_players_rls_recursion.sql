-- Fix: Resolve infinite recursion in players RLS policies
-- Run this in your Supabase SQL Editor

-- Create helper function to check if user is a coach of a team (bypasses RLS)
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

-- Drop existing players policies
DROP POLICY IF EXISTS "Users can view players in their teams" ON public.players;
DROP POLICY IF EXISTS "Coaches can create players" ON public.players;
DROP POLICY IF EXISTS "Coaches can update players in their teams" ON public.players;

-- Recreate players policies using SECURITY DEFINER functions to break recursion
CREATE POLICY "Users can view players in their teams"
  ON public.players FOR SELECT
  USING (
    auth.uid() = user_id OR
    (team_id IS NOT NULL AND public.is_coach_of_team(team_id, auth.uid())) OR
    (team_id IS NOT NULL AND public.is_player_on_team(team_id, auth.uid()))
  );

CREATE POLICY "Coaches can create players"
  ON public.players FOR INSERT
  WITH CHECK (
    team_id IS NULL OR public.is_coach_of_team(team_id, auth.uid())
  );

CREATE POLICY "Players can create their own profile"
  ON public.players FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Coaches can update players in their teams"
  ON public.players FOR UPDATE
  USING (
    team_id IS NOT NULL AND public.is_coach_of_team(team_id, auth.uid())
  );
