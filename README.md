<p align="center">
  <img src="src/assets/playbook-logo.png" alt="Playbook" width="220" />
</p>

<h1 align="center">Playbook</h1>

<p align="center">
  <b>AI-powered coaching intelligence for basketball teams.</b><br/>
  🥈 <b>2nd Place at StangHacks</b>
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white" />
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres-3ECF8E?logo=supabase&logoColor=white" />
  <img alt="Groq" src="https://img.shields.io/badge/Groq-Llama-F55036" />
</p>

<p align="center">
  <img src="src/assets/dashboard-preview.png" alt="Playbook dashboard" width="800" />
</p>

---

## About

Playbook connects coaches and players around film, feedback and data. Coaches upload game film or record timeouts on a sideline device. Playbook turns that into scouting insights, player stats and personalized feedback, and each player gets a dashboard focused on their own development.

## Features

### For coaches
- **Video analysis**: upload game film. Frames are analyzed with a vision model to track the ball, detect players by jersey number, map court zones (paint, wings, corners…) and identify schemes such as pick-and-roll or a 2-3 zone.
- **AI assistant**: a chat assistant that knows your roster, sessions and stats.
- **Team management**: create teams, share join codes and manage your roster.
- **Sessions and stats**: log practices and games, and view performance trends in charts.
- **Recordings**: audio from timeouts and key moments, captured on an ESP32 sideline device and synced automatically.
- **Announcements and feedback**: post updates to the team and send targeted feedback to players.

### For players
- **Personal dashboard** with stats, feedback and team updates.
- **Clip analysis**: upload your own clips and get AI breakdowns.
- **AI coach**: ask questions about your game and get suggestions for improving.

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Recharts, TanStack Query |
| Backend | Supabase (Postgres, Auth, Storage, Row Level Security) and a Node/Express ingest server |
| AI | Groq (Llama 4 Scout vision, Llama 3.1), Deepgram (speech-to-text) |
| Hardware | ESP32 audio recorder that uploads to the ingest server |

## Project structure

```
playbook/
├── src/
│   ├── pages/           # Landing, auth, coach/ and player/ views
│   ├── components/      # Layouts, route guards, shadcn/ui primitives
│   ├── services/        # Supabase data access + AI integrations (groq, videoProcessing)
│   ├── hooks/           # React Query hooks (auth, teams, players, sessions…)
│   └── types/           # Database types
├── backend/             # Express server that receives recordings from the device
├── supabase/            # SQL schema, storage setup and policy migrations
└── docs/                # Detailed setup guides
```

## Getting started

### Prerequisites
- Node.js 18+
- A [Supabase](https://supabase.com) project
- API keys for [Groq](https://console.groq.com) and (optionally) [Deepgram](https://deepgram.com)

### 1. Install and configure

```bash
git clone https://github.com/aayan158/playbook.git
cd playbook
npm install
cp .env.example .env   # fill in your keys
```

### 2. Set up the database

In the Supabase SQL editor, run `supabase/schema.sql`, then the other scripts in `supabase/`. For details, see [docs/supabase-setup.md](docs/supabase-setup.md).

### 3. Run the app

```bash
npm run dev
```

The app runs at `http://localhost:8080`.

### 4. (Optional) Run the recording backend

```bash
cd backend
npm install
cp .env.example .env   # Supabase URL + service role key
npm run dev
```

For the device API, see [docs/backend-setup.md](docs/backend-setup.md) and [backend/README.md](backend/README.md).

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Lint the codebase |
| `npm test` | Run tests |

## Team

Built at **StangHacks**, where it won 2nd place.
