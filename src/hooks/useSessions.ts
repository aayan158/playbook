import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { sessionsService } from '@/services/sessions';
import { useAuth } from './useAuth';

export const useSessions = (teamId?: string) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const queryKey = teamId ? ['sessions', teamId] : ['sessions', 'coach', user?.id];

  const { data: sessions, isLoading, error } = useQuery({
    queryKey,
    queryFn: async () => {
      if (teamId) {
        return sessionsService.getSessionsByTeam(teamId);
      }
      if (user?.role === 'coach' && user?.id) {
        return sessionsService.getSessionsByCoach(user.id);
      }
      return [];
    },
    enabled: !!user && (!!teamId || user.role === 'coach'),
  });

  const createSession = useMutation({
    mutationFn: async (session: {
      teamId: string;
      type: 'practice' | 'game';
      date: string;
      durationMinutes: number;
    }) => {
      if (!user?.id) throw new Error('User not authenticated');
      return sessionsService.createSession({
        team_id: session.teamId,
        coach_id: user.id,
        type: session.type,
        date: session.date,
        duration_minutes: session.durationMinutes,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
  });

  const updateSession = useMutation({
    mutationFn: async ({ sessionId, updates }: { sessionId: string; updates: any }) => {
      return sessionsService.updateSession(sessionId, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
  });

  const deleteSession = useMutation({
    mutationFn: async (sessionId: string) => {
      return sessionsService.deleteSession(sessionId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
  });

  return {
    sessions,
    isLoading,
    error,
    createSession,
    updateSession,
    deleteSession,
  };
};
