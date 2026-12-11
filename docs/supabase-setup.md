# Supabase Integration Setup Guide

This project is now integrated with Supabase as the backend database. Follow these steps to complete the setup.

## Prerequisites

1. A Supabase account (sign up at [supabase.com](https://supabase.com))
2. A Supabase project created

## Setup Steps

### 1. Install Dependencies

```bash
npm install
# or
bun install
```

### 2. Create Supabase Project

1. Go to [app.supabase.com](https://app.supabase.com)
2. Create a new project
3. Wait for the project to be fully provisioned

### 3. Set Up Database Schema

1. In your Supabase project, go to the SQL Editor
2. Copy the contents of `supabase/schema.sql`
3. Paste and run it in the SQL Editor
4. This will create all necessary tables, indexes, and Row Level Security (RLS) policies

### 4. Configure Environment Variables

1. In your Supabase project, go to Settings → API
2. Copy your Project URL and anon/public key
3. Create a `.env` file in the root of this project:

```env
VITE_SUPABASE_URL=your_project_url_here
VITE_SUPABASE_ANON_KEY=your_anon_key_here
VITE_GROQ_API_KEY=your_groq_api_key_here
VITE_DEEPGRAM_API_KEY=your_deepgram_api_key_here
```

**Important:** Never commit your `.env` file to version control. It's already in `.gitignore`.

### 5. Verify Setup

1. Start your development server:
   ```bash
   npm run dev
   ```

2. Navigate to `/auth` and try creating an account
3. You should be able to sign up and sign in

## Database Schema

The following tables are created:

- **users**: User profiles (extends Supabase auth.users)
- **teams**: Teams managed by coaches
- **players**: Player profiles linked to users and teams
- **sessions**: Practice and game sessions
- **feedback**: Coach feedback for players
- **announcements**: Team announcements
- **player_stats**: Player performance statistics

## Row Level Security (RLS)

All tables have RLS enabled with policies that ensure:
- Users can only access data they're authorized to see
- Coaches can manage their teams, players, sessions, and feedback
- Players can view their own data and team information

## Services

The following services are available in `src/services/`:

- `auth.ts` - Authentication (sign up, sign in, sign out)
- `teams.ts` - Team management
- `players.ts` - Player management
- `sessions.ts` - Session management
- `feedback.ts` - Feedback management
- `stats.ts` - Statistics management
- `announcements.ts` - Announcement management

## Hooks

- `useAuth()` - Authentication hook that provides user state and auth methods

## Example Usage

### Using React Query with Supabase

```typescript
import { useQuery } from '@tanstack/react-query';
import { playersService } from '@/services/players';

function CoachPlayers() {
  const { user } = useAuth();
  const { data: players, isLoading } = useQuery({
    queryKey: ['players', user?.id],
    queryFn: () => playersService.getPlayersByCoach(user!.id),
    enabled: !!user,
  });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div>
      {players?.map(player => (
        <div key={player.id}>{player.user.name}</div>
      ))}
    </div>
  );
}
```

### Creating Data

```typescript
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { teamsService } from '@/services/teams';

function CreateTeam() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const createTeam = useMutation({
    mutationFn: (name: string) => teamsService.createTeam(user!.id, name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams', user?.id] });
    },
  });

  return (
    <button onClick={() => createTeam.mutate('My Team')}>
      Create Team
    </button>
  );
}
```

## Next Steps

1. Update your components to use the Supabase services instead of mock data
2. Add error handling and loading states
3. Implement real-time subscriptions if needed (using Supabase Realtime)
4. Add file storage for player clips/videos if needed

## Troubleshooting

### "Supabase URL and Anon Key must be set"
- Make sure your `.env` file exists and has the correct values
- Restart your development server after creating/updating `.env`

### Authentication errors
- Check that the database schema has been set up correctly
- Verify RLS policies are in place
- Check the Supabase dashboard logs for errors

### Permission denied errors
- Ensure RLS policies are correctly configured
- Verify the user is authenticated
- Check that the user has the correct role (coach/player)
