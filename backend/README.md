# Playbook Backend API

Backend server to receive audio recordings from the ESP32 device.

## Setup

1. **Install dependencies:**
   ```bash
   cd backend
   npm install
   ```

2. **Configure environment:**
   - Copy `.env.example` to `.env`
   - Add your Supabase credentials:
     - `SUPABASE_URL`: Your Supabase project URL
     - `SUPABASE_SERVICE_ROLE_KEY`: Your Supabase service role key (from Settings → API)
   - Set `PORT` (default: 3000)

3. **Create Supabase Storage Bucket:**
   - Go to Supabase Dashboard → Storage
   - Create a new bucket named `recordings`
   - Set it to public (or configure RLS policies)
   - Add policy: Allow authenticated users to upload

4. **Run the server:**
   ```bash
   npm run dev    # Development with auto-reload
   # or
   npm start      # Production
   ```

## API Endpoints

### `POST /api/recordings/upload`
Upload audio recording from device.

**Headers:**
- `X-Team-ID`: UUID of the team
- `X-Coach-ID`: UUID of the coach
- `X-Recording-Type`: "timeout" or "key_moment" (default: "timeout")
- `X-Session-ID`: Device session ID
- `X-Markers`: JSON array of marker timestamps in seconds (optional)

**Body:**
- Multipart form data with `audio` field containing WAV file

**Response:**
```json
{
  "success": true,
  "recording": { ... },
  "message": "Recording uploaded successfully"
}
```

### `POST /api/marker`
Receive marker events (for backward compatibility).

### `POST /api/session`
Receive session events (for tracking).

## Device Configuration

Update the device code to send:
- `X-Team-ID` instead of `X-Team`
- `X-Coach-ID` instead of `X-Coach-Name`
- `X-Recording-Type` header
- `X-Markers` as JSON array in headers

## Supabase Storage Setup

1. Create bucket: `recordings`
2. Make it public or configure RLS
3. Storage path: `recordings/{team_id}/{timestamp}_{session_id}.wav`
