import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '@/services/auth';
import { User } from '@/types/database';

export const useAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // Check for existing session
    const checkSession = async () => {
      try {
        const { user: currentUser, error } = await authService.getCurrentUser();
        if (error) {
          console.error('Error getting current user:', error);
        }
        setUser(currentUser);
      } catch (error) {
        console.error('Error checking session:', error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkSession();

    // Listen for auth state changes
    try {
      const { data: { subscription } } = authService.onAuthStateChange(async (event, session) => {
        try {
          if (event === 'SIGNED_IN' && session) {
            const { user: currentUser } = await authService.getCurrentUser();
            setUser(currentUser);
          } else if (event === 'SIGNED_OUT') {
            setUser(null);
            navigate('/auth');
          }
        } catch (error) {
          console.error('Error in auth state change handler:', error);
        }
      });

      return () => {
        subscription.unsubscribe();
      };
    } catch (error) {
      console.error('Error setting up auth state listener:', error);
      return () => {};
    }
  }, [navigate]);

  const signIn = async (email: string, password: string) => {
    const { user: signedInUser, error } = await authService.signIn(email, password);
    if (error) {
      throw error;
    }
    setUser(signedInUser);
    return signedInUser;
  };

  const signUp = async (email: string, password: string, name: string, role: 'coach' | 'player') => {
    const { user: newUser, error } = await authService.signUp(email, password, name, role);
    if (error) {
      throw error;
    }
    setUser(newUser);
    return newUser;
  };

  const signOut = async () => {
    const { error } = await authService.signOut();
    if (error) {
      throw error;
    }
    setUser(null);
    navigate('/auth');
  };

  return {
    user,
    loading,
    signIn,
    signUp,
    signOut,
    isAuthenticated: !!user,
  };
};
