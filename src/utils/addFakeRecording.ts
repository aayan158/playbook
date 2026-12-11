// Script to add a fake recording with transcript
// Run this in the browser console or create a button to trigger it

import { createFakeRecording } from './generateFakeRecording';
import { supabase } from '@/lib/supabase';

export async function addFakeRecordingToCurrentCoach() {
  try {
    // Get current user
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (!authUser) {
      throw new Error('Not authenticated');
    }

    // Get user record
    const { data: user } = await supabase
      .from('users')
      .select('*')
      .eq('id', authUser.id)
      .single();

    if (!user || user.role !== 'coach') {
      throw new Error('Current user is not a coach');
    }

    // Create fake recording
    const recording = await createFakeRecording(user.id);
    
    console.log('✅ Fake recording created:', recording);
    return recording;
  } catch (error) {
    console.error('❌ Error:', error);
    throw error;
  }
}

// For use in browser console:
// import { addFakeRecordingToCurrentCoach } from '@/utils/addFakeRecording';
// await addFakeRecordingToCurrentCoach();
