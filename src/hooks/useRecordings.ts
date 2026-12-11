import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { recordingsService } from '@/services/recordings';
import { useAuth } from './useAuth';

export const useRecordings = (teamId?: string) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const queryKey = teamId ? ['recordings', teamId] : ['recordings', 'coach', user?.id];

  const { data: recordings, isLoading, error } = useQuery({
    queryKey,
    queryFn: async () => {
      if (teamId) {
        return recordingsService.getRecordingsByTeam(teamId);
      }
      if (user?.role === 'coach' && user?.id) {
        return recordingsService.getRecordingsByCoach(user.id);
      }
      return [];
    },
    enabled: !!user && (!!teamId || user.role === 'coach'),
  });

  const createRecording = useMutation({
    mutationFn: async (recording: {
      teamId: string;
      sessionId?: string | null;
      type: 'timeout' | 'key_moment';
      audioUrl: string;
      transcript?: string | null;
      durationSeconds: number;
      timestamp: string;
      metadata?: Record<string, any> | null;
    }) => {
      if (!user?.id) throw new Error('User not authenticated');
      return recordingsService.createRecording({
        team_id: recording.teamId,
        coach_id: user.id,
        session_id: recording.sessionId || null,
        type: recording.type,
        audio_url: recording.audioUrl,
        transcript: recording.transcript || null,
        duration_seconds: recording.durationSeconds,
        timestamp: recording.timestamp,
        metadata: recording.metadata || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recordings'] });
    },
  });

  const updateRecording = useMutation({
    mutationFn: async ({ recordingId, updates }: { recordingId: string; updates: any }) => {
      return recordingsService.updateRecording(recordingId, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recordings'] });
    },
  });

  const deleteRecording = useMutation({
    mutationFn: async (recordingId: string) => {
      return recordingsService.deleteRecording(recordingId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recordings'] });
    },
  });

  return {
    recordings,
    isLoading,
    error,
    createRecording,
    updateRecording,
    deleteRecording,
  };
};
