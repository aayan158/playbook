import { teamsService } from './teams';
import { playersService } from './players';
import { sessionsService } from './sessions';
import { feedbackService } from './feedback';
import { statsService } from './stats';
import { announcementsService } from './announcements';
import { ChatContext } from './groq';

export const aiContextService = {
  async getCoachContext(userId: string): Promise<ChatContext> {
    const context: ChatContext = {
      userRole: 'coach',
    };

    try {
      // Get user info
      const { supabase } = await import('@/lib/supabase');
      const { data: user } = await supabase.from('users').select('name').eq('id', userId).single();
      if (user) context.userName = user.name;

      // Get teams
      try {
        const teams = await teamsService.getTeamsByCoach(userId);
        context.teams = teams.map(t => ({ id: t.id, name: t.name }));
        
        // Get player counts for each team
        for (const team of context.teams) {
          try {
            const teamPlayers = await playersService.getPlayersByTeam(team.id);
            team.playersCount = teamPlayers.length;
          } catch (e) {
            // Ignore errors
          }
        }
      } catch (e) {
        context.teams = [];
      }

      // Get all players
      try {
        const players = await playersService.getPlayersByCoach(userId);
        context.players = players.map(p => ({
          name: p.user?.name || 'Unknown',
          jerseyNumber: p.jersey_number || undefined,
          position: p.position || undefined,
        }));
      } catch (e) {
        context.players = [];
      }

      // Get recent sessions
      try {
        const sessions = await sessionsService.getSessionsByCoach(userId);
        context.sessions = sessions.slice(0, 10).map(s => ({
          type: s.type,
          date: s.date,
          duration: s.duration_minutes,
        }));
      } catch (e) {
        context.sessions = [];
      }

      // Get recent feedback
      try {
        const feedback = await feedbackService.getFeedbackByCoach(userId);
        context.feedback = feedback.slice(0, 10).map(f => ({
          playerName: f.player?.user?.name || 'Unknown',
          content: f.content,
          type: f.type,
          date: f.created_at,
        }));
      } catch (e) {
        context.feedback = [];
      }

      // Get stats summary
      try {
        const sessions = await sessionsService.getSessionsByCoach(userId);
        const players = await playersService.getPlayersByCoach(userId);
        context.stats = [
          { label: 'Total Teams', value: String(context.teams?.length || 0) },
          { label: 'Total Players', value: String(context.players?.length || 0) },
          { label: 'Total Sessions', value: String(sessions.length) },
        ];
      } catch (e) {
        context.stats = [];
      }
    } catch (error) {
      console.error('Error building coach context:', error);
    }

    return context;
  },

  async getPlayerContext(userId: string): Promise<ChatContext> {
    const context: ChatContext = {
      userRole: 'player',
    };

    try {
      // Get user info
      const { supabase } = await import('@/lib/supabase');
      const { data: user } = await supabase.from('users').select('name').eq('id', userId).single();
      if (user) context.userName = user.name;

      // Get player record
      try {
        const player = await playersService.getPlayerByUserId(userId);
        context.players = [{
          name: player.user?.name || 'Unknown',
          jerseyNumber: player.jersey_number || undefined,
          position: player.position || undefined,
        }];

        // Get player stats
        try {
          const playerStats = await statsService.getStatsByPlayer(player.id);
          if (playerStats && playerStats.length > 0) {
            const latestStat = playerStats[0];
            context.players[0].score = (latestStat as any).score;
          }
        } catch (e) {
          // Ignore
        }
      } catch (e) {
        context.players = [];
      }

      // Get feedback
      try {
        if (context.players && context.players.length > 0) {
          const player = await playersService.getPlayerByUserId(userId);
          const feedback = await feedbackService.getFeedbackByPlayer(player.id);
          context.feedback = feedback.slice(0, 10).map(f => ({
            playerName: context.userName || 'You',
            content: f.content,
            type: f.type,
            date: f.created_at,
          }));
        }
      } catch (e) {
        context.feedback = [];
      }

      // Get sessions
      try {
        if (context.players && context.players.length > 0) {
          const player = await playersService.getPlayerByUserId(userId);
          if (player.team_id) {
            const sessions = await sessionsService.getSessionsByTeam(player.team_id);
            context.sessions = sessions.slice(0, 10).map(s => ({
              type: s.type,
              date: s.date,
              duration: s.duration_minutes,
            }));
          }
        }
      } catch (e) {
        context.sessions = [];
      }

      // Get announcements
      try {
        if (context.players && context.players.length > 0) {
          const player = await playersService.getPlayerByUserId(userId);
          if (player.team_id) {
            const announcements = await announcementsService.getAnnouncementsByTeam(player.team_id);
            context.announcements = announcements.slice(0, 5).map(a => ({
              title: a.title,
              content: a.content,
              date: a.created_at,
            }));
          }
        }
      } catch (e) {
        context.announcements = [];
      }

      // Get stats
      try {
        if (context.players && context.players.length > 0) {
          const player = await playersService.getPlayerByUserId(userId);
          const playerStats = await statsService.getStatsByPlayer(player.id);
          context.stats = [
            { label: 'Sessions Attended', value: String(context.sessions?.length || 0) },
            { label: 'Feedback Received', value: String(context.feedback?.length || 0) },
          ];
        }
      } catch (e) {
        context.stats = [];
      }
    } catch (error) {
      console.error('Error building player context:', error);
    }

    return context;
  },
};
