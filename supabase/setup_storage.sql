-- Setup Supabase Storage for recordings
-- Run this in your Supabase SQL Editor

-- Create the recordings bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('recordings', 'recordings', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload files
CREATE POLICY "Authenticated users can upload recordings"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'recordings');

-- Allow authenticated users to read recordings
CREATE POLICY "Authenticated users can read recordings"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'recordings');

-- Allow service role to manage all recordings (for backend)
CREATE POLICY "Service role can manage recordings"
ON storage.objects FOR ALL
TO service_role
USING (bucket_id = 'recordings')
WITH CHECK (bucket_id = 'recordings');
