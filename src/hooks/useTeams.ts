import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { teamsService } from '@/services/teams';
import { useAuth } from './useAuth';

export const useTeams = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: teams, isLoading, error } = useQuery({
    queryKey: ['teams', user?.id],
    queryFn: async () => {
      if (user?.role === 'coach' && user?.id) {
        return teamsService.getTeamsByCoach(user.id);
      }
      return [];
    },
    enabled: !!user && user.role === 'coach',
  });

  const createTeam = useMutation({
    mutationFn: async (name: string) => {
      if (!user?.id) throw new Error('User not authenticated');
      return teamsService.createTeam(user.id, name);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams', user?.id] });
    },
  });

  const updateTeam = useMutation({
    mutationFn: async ({ teamId, updates }: { teamId: string; updates: any }) => {
      return teamsService.updateTeam(teamId, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams', user?.id] });
    },
  });

  const deleteTeam = useMutation({
    mutationFn: async (teamId: string) => {
      return teamsService.deleteTeam(teamId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams', user?.id] });
    },
  });

  return {
    teams,
    isLoading,
    error,
    createTeam,
    updateTeam,
    deleteTeam,
  };
};
