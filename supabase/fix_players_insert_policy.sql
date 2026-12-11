-- Fix: Allow players to create their own player record when joining a team
-- Run this in your Supabase SQL Editor

-- Add policy to allow players to create their own profile
CREATE POLICY "Players can create their own profile"
  ON public.players FOR INSERT
  WITH CHECK (auth.uid() = user_id);
