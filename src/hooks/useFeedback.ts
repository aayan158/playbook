import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { feedbackService } from '@/services/feedback';
import { useAuth } from './useAuth';

export const useFeedback = (playerId?: string, sessionId?: string) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const queryKey = playerId
    ? ['feedback', 'player', playerId]
    : sessionId
    ? ['feedback', 'session', sessionId]
    : ['feedback', 'coach', user?.id];

  const { data: feedback, isLoading, error } = useQuery({
    queryKey,
    queryFn: async () => {
      if (playerId) {
        return feedbackService.getFeedbackByPlayer(playerId);
      }
      if (sessionId) {
        return feedbackService.getFeedbackBySession(sessionId);
      }
      if (user?.role === 'coach' && user?.id) {
        return feedbackService.getFeedbackByCoach(user.id);
      }
      if (user?.role === 'player' && user?.id) {
        // Get player's feedback
        const { playersService } = await import('@/services/players');
        const player = await playersService.getPlayerByUserId(user.id);
        return feedbackService.getFeedbackByPlayer(player.id);
      }
      return [];
    },
    enabled: !!user,
  });

  const createFeedback = useMutation({
    mutationFn: async (data: {
      sessionId?: string | null;
      playerId: string;
      content: string;
      type: 'tactical' | 'motivational' | 'corrective' | 'praise';
    }) => {
      if (!user?.id) throw new Error('User not authenticated');
      return feedbackService.createFeedback({
        session_id: data.sessionId ?? null,
        player_id: data.playerId,
        coach_id: user.id,
        content: data.content,
        type: data.type,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feedback'] });
    },
  });

  const updateFeedback = useMutation({
    mutationFn: async ({ feedbackId, updates }: { feedbackId: string; updates: any }) => {
      return feedbackService.updateFeedback(feedbackId, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feedback'] });
    },
  });

  const deleteFeedback = useMutation({
    mutationFn: async (feedbackId: string) => {
      return feedbackService.deleteFeedback(feedbackId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feedback'] });
    },
  });

  return {
    feedback,
    isLoading,
    error,
    createFeedback,
    updateFeedback,
    deleteFeedback,
  };
};
