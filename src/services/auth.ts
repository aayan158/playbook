import { supabase } from '@/lib/supabase';
import { UserRole } from '@/types/database';

export interface AuthResponse {
  user: any;
  error: Error | null;
}

export const authService = {
  async signUp(email: string, password: string, name: string, role: UserRole) {
    // Sign up with Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
          role,
        },
      },
    });

    if (authError) {
      return { user: null, error: authError };
    }

    if (!authData.user) {
      return { user: null, error: new Error('Failed to create user') };
    }

    // Create user profile in users table
    const { data: profileData, error: profileError } = await supabase
      .from('users')
      .insert({
        id: authData.user.id,
        email: authData.user.email!,
        name,
        role,
      })
      .select()
      .single();

    if (profileError) {
      // If profile creation fails, we should clean up the auth user
      // For now, just return the error
      return { user: null, error: profileError };
    }

    return { user: profileData, error: null };
  },

  async signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return { user: null, error };
    }

    // Fetch user profile
    if (data.user) {
      const { data: profile, error: profileError } = await supabase
        .from('users')
        .select('*')
        .eq('id', data.user.id)
        .single();

      if (profileError) {
        return { user: null, error: profileError };
      }

      return { user: profile, error: null };
    }

    return { user: null, error: new Error('No user data returned') };
  },

  async signOut() {
    const { error } = await supabase.auth.signOut();
    return { error };
  },

  async getCurrentUser() {
    try {
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();

      if (authError || !authUser) {
        return { user: null, error: authError || null };
      }

      // Try to get user profile, but don't fail if table doesn't exist yet
      const { data: profile, error: profileError } = await supabase
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .single();

      // If profile doesn't exist, return auth user with basic info
      if (profileError) {
        // If it's a "relation does not exist" error, the schema hasn't been set up
        if (profileError.code === '42P01' || profileError.message?.includes('does not exist')) {
          console.warn('⚠️ Users table does not exist. Please run the database schema from supabase/schema.sql');
          return { 
            user: { 
              id: authUser.id, 
              email: authUser.email || '', 
              name: authUser.user_metadata?.name || '', 
              role: authUser.user_metadata?.role || 'coach' 
            }, 
            error: null 
          };
        }
        return { user: null, error: profileError };
      }

      return { user: profile, error: null };
    } catch (error: any) {
      console.error('Error in getCurrentUser:', error);
      return { user: null, error };
    }
  },

  async updateProfile(userId: string, updates: { name?: string; email?: string }) {
    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      return { user: null, error };
    }

    // Also update auth email if email changed
    if (updates.email) {
      const { error: emailError } = await supabase.auth.updateUser({
        email: updates.email,
      });
      if (emailError) {
        console.error('Error updating auth email:', emailError);
      }
    }

    return { user: data, error: null };
  },

  async getSession() {
    const { data: { session }, error } = await supabase.auth.getSession();
    return { session, error };
  },

  // Listen to auth state changes
  onAuthStateChange(callback: (event: string, session: any) => void) {
    return supabase.auth.onAuthStateChange((event, session) => {
      callback(event, session);
    });
  },
};
