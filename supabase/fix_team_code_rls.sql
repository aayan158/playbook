-- Fix: Allow players to view teams by code for joining
-- Run this in your Supabase SQL Editor

-- Drop the policy if it exists
DROP POLICY IF EXISTS "Anyone can view teams by code for joining" ON public.teams;

-- Create policy to allow authenticated users to view teams (needed for code lookup)
-- The team code itself acts as the access control mechanism
CREATE POLICY "Anyone can view teams by code for joining"
  ON public.teams FOR SELECT
  USING (auth.uid() IS NOT NULL);
