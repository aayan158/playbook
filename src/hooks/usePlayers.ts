import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { playersService } from '@/services/players';
import { useAuth } from './useAuth';

export const usePlayers = (teamId?: string) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const queryKey = teamId ? ['players', teamId] : ['players', 'coach', user?.id];

  const { data: players, isLoading, error } = useQuery({
    queryKey,
    queryFn: async () => {
      if (teamId) {
        return playersService.getPlayersByTeam(teamId);
      }
      if (user?.role === 'coach' && user?.id) {
        return playersService.getPlayersByCoach(user.id);
      }
      return [];
    },
    enabled: !!user && (!!teamId || user.role === 'coach'),
  });

  const createPlayer = useMutation({
    mutationFn: async (data: {
      userId: string;
      teamId: string | null;
      jerseyNumber: number | null;
      position: string | null;
    }) => {
      return playersService.createPlayer(
        data.userId,
        data.teamId,
        data.jerseyNumber,
        data.position
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['players'] });
    },
  });

  const updatePlayer = useMutation({
    mutationFn: async ({ playerId, updates }: { playerId: string; updates: any }) => {
      return playersService.updatePlayer(playerId, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['players'] });
    },
  });

  const deletePlayer = useMutation({
    mutationFn: async (playerId: string) => {
      return playersService.deletePlayer(playerId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['players'] });
    },
  });

  const joinTeamByCode = useMutation({
    mutationFn: async (data: {
      userId: string;
      teamCode: string;
      jerseyNumber: number | null;
      position: string | null;
    }) => {
      return playersService.joinTeamByCode(
        data.userId,
        data.teamCode,
        data.jerseyNumber,
        data.position
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['players'] });
      queryClient.invalidateQueries({ queryKey: ['teams'] });
    },
  });

  return {
    players,
    isLoading,
    error,
    createPlayer,
    updatePlayer,
    deletePlayer,
    joinTeamByCode,
  };
};
