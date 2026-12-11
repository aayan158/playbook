import express from 'express';
import multer from 'multer';
import { createClient } from '@supabase/supabase-js';
import cors from 'cors';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// CORS - allow device to connect
app.use(cors());
app.use(express.json());

// Initialize Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY; // Use service role key for backend

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing Supabase credentials. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Configure multer for file uploads (store in memory)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max file size
  },
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Upload recording endpoint
app.post('/api/recordings/upload', upload.single('audio'), async (req, res) => {
  try {
    // Get headers from device
    const teamId = req.headers['x-team-id'];
    const coachId = req.headers['x-coach-id'];
    const recordingType = req.headers['x-recording-type'] || 'timeout';
    const sessionId = req.headers['x-session-id'] || String(Date.now());
    const markersHeader = req.headers['x-markers'];
    
    // Validate required fields
    if (!teamId || !coachId) {
      return res.status(400).json({ 
        error: 'Missing required headers: X-Team-ID and X-Coach-ID are required' 
      });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No audio file provided' });
    }

    // Parse markers if provided
    let markers = [];
    if (markersHeader) {
      try {
        markers = JSON.parse(markersHeader);
      } catch (e) {
        console.warn('Failed to parse markers:', e);
      }
    }

    // Calculate duration from file (WAV file - approximate)
    // WAV header: sample rate * channels * bits per sample / 8 = bytes per second
    const sampleRate = 8000; // Device uses 8000 Hz
    const channels = 1; // Mono
    const bitsPerSample = 16;
    const bytesPerSecond = (sampleRate * channels * bitsPerSample) / 8;
    const durationSeconds = Math.floor(req.file.size / bytesPerSecond);

    // Generate unique filename
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `recordings/${teamId}/${timestamp}_${sessionId}.wav`;

    // Upload to Supabase Storage
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('recordings')
      .upload(filename, req.file.buffer, {
        contentType: 'audio/wav',
        upsert: false,
      });

    if (uploadError) {
      console.error('Storage upload error:', uploadError);
      return res.status(500).json({ error: 'Failed to upload audio file', details: uploadError.message });
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from('recordings')
      .getPublicUrl(filename);

    const audioUrl = urlData.publicUrl;

    // Create recording record in database
    const { data: recordingData, error: dbError } = await supabase
      .from('recordings')
      .insert({
        team_id: teamId,
        coach_id: coachId,
        session_id: null, // Can be linked later if needed
        type: recordingType === 'key_moment' ? 'key_moment' : 'timeout',
        audio_url: audioUrl,
        transcript: null, // Can be added later via transcription
        duration_seconds: durationSeconds,
        timestamp: new Date().toISOString(),
        metadata: {
          session_id: sessionId,
          markers: markers,
          file_size: req.file.size,
          sample_rate: sampleRate,
        },
      })
      .select()
      .single();

    if (dbError) {
      console.error('Database error:', dbError);
      // Try to delete uploaded file if DB insert fails
      await supabase.storage.from('recordings').remove([filename]);
      return res.status(500).json({ error: 'Failed to create recording record', details: dbError.message });
    }

    res.status(201).json({
      success: true,
      recording: recordingData,
      message: 'Recording uploaded successfully',
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Internal server error', details: error.message });
  }
});

// Marker endpoint (for backward compatibility, but markers should be in upload)
app.post('/api/marker', async (req, res) => {
  try {
    const { session, marker, timestamp_sec } = req.body;
    
    // This endpoint can be used to update existing recordings with markers
    // For now, just acknowledge receipt
    res.json({ success: true, message: 'Marker received' });
  } catch (error) {
    console.error('Marker error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Session event endpoint (for tracking)
app.post('/api/session', async (req, res) => {
  try {
    const { event, session, coach, team, markers } = req.body;
    
    // Log the event (can be stored in a separate events table if needed)
    console.log('Session event:', { event, session, coach, team, markers });
    
    res.json({ success: true, message: 'Event logged' });
  } catch (error) {
    console.error('Session event error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Playbook Backend Server running on port ${PORT}`);
  console.log(`📡 Upload endpoint: http://localhost:${PORT}/api/recordings/upload`);
});
