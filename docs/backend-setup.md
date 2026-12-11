# Backend Setup Instructions

## What You Need to Do:

### 1. Install Backend Dependencies

```bash
cd backend
npm install
```

### 2. Set Up Environment Variables

Create `backend/.env` file:

```env
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
PORT=3000
```

**To get your Service Role Key:**
- Go to Supabase Dashboard → Settings → API
- Copy the "service_role" key (NOT the anon key)
- ⚠️ Keep this secret! Never commit it to git.

### 3. Set Up Supabase Storage

Run the SQL script in your Supabase SQL Editor:

```bash
# File: supabase/setup_storage.sql
```

Or manually:
1. Go to Supabase Dashboard → Storage
2. Click "New bucket"
3. Name: `recordings`
4. Make it **Public**
5. Click "Create bucket"

### 4. Start the Backend Server

```bash
cd backend
npm run dev
```

The server will run on `http://localhost:3000`

### 5. Update Device Code

The device needs to send these headers:
- `X-Team-ID`: UUID string (not team name)
- `X-Coach-ID`: UUID string (not coach name)
- `X-Recording-Type`: "timeout" or "key_moment"
- `X-Session-ID`: Device session ID
- `X-Markers`: JSON array of timestamps (optional)

### 6. Test the Upload

Once the backend is running, the device should be able to upload recordings to:
```
POST http://your-server-ip:3000/api/recordings/upload
```

## What the Backend Does:

1. ✅ Receives WAV file from device
2. ✅ Uploads to Supabase Storage
3. ✅ Creates recording record in database
4. ✅ Stores markers in metadata
5. ✅ Returns success response

## Production Deployment

For production, you'll need to:
- Deploy the backend server (Railway, Render, Fly.io, etc.)
- Update device code with production URL
- Set up environment variables on your hosting platform
