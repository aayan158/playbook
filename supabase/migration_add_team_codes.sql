-- Migration: Add team codes to existing teams table
-- Run this in your Supabase SQL Editor if you already have a teams table

-- Add code column if it doesn't exist
ALTER TABLE public.teams 
ADD COLUMN IF NOT EXISTS code TEXT;

-- Make it unique and not null (will fail if there are existing rows, so generate codes first)
-- First, generate codes for existing teams
DO $$
DECLARE
  team_record RECORD;
  new_code TEXT;
  code_exists BOOLEAN;
BEGIN
  FOR team_record IN SELECT id FROM public.teams WHERE code IS NULL LOOP
    LOOP
      -- Generate a 6-character alphanumeric code
      new_code := UPPER(
        SUBSTRING(
          MD5(RANDOM()::TEXT || NOW()::TEXT || team_record.id::TEXT),
          1, 6
        )
      );
      
      -- Check if code already exists
      SELECT EXISTS(SELECT 1 FROM public.teams WHERE code = new_code) INTO code_exists;
      
      -- Exit loop if code is unique
      EXIT WHEN NOT code_exists;
    END LOOP;
    
    -- Update the team with the new code
    UPDATE public.teams SET code = new_code WHERE id = team_record.id;
  END LOOP;
END $$;

-- Now make code unique and not null
ALTER TABLE public.teams 
ALTER COLUMN code SET NOT NULL;

-- Add unique constraint (if not already exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'teams_code_key'
  ) THEN
    ALTER TABLE public.teams ADD CONSTRAINT teams_code_key UNIQUE (code);
  END IF;
END $$;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_teams_code ON public.teams(code);
