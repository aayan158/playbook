import { recordingsService } from '@/services/recordings';
import { teamsService } from '@/services/teams';
import { groqService } from '@/services/groq';

// Generate a realistic coach timeout transcript with timestamps
export function generateTimeoutTranscriptWithTimestamps(): { transcript: string; keypoints: Array<{ timestamp: number; text: string }> } {
  const fullTranscript = `Alright listen up everyone. We're down by four with three minutes left. We need to lock down on defense right now. They're getting too many easy looks in the paint. Shravan I need you to help on the weak side when they drive. Aayan stay tight on their shooter, don't give him any space. We need to rebound better too. Box out every single time. On offense let's run our motion set. Get the ball moving, find the open man. We've got time but we need to execute. Let's go, bring the energy.`;
  
  // Key points at specific timestamps (in seconds)
  const keypoints = [
    { timestamp: 3, text: "Down by four, three minutes left - need defensive focus" },
    { timestamp: 8, text: "Shravan assigned to weak side help defense" },
    { timestamp: 12, text: "Aayan needs to stay tight on shooter" },
    { timestamp: 18, text: "Emphasis on rebounding and boxing out" },
    { timestamp: 25, text: "Offense strategy: run motion set, move the ball" },
    { timestamp: 32, text: "Final call to action: execute and bring energy" }
  ];
  
  return { transcript: fullTranscript, keypoints };
}

// Create a fake recording with transcript, summary, and keypoints
export async function createFakeRecording(coachId: string, teamId?: string, specificDate?: Date) {
  try {
    // If no team provided, get the coach's first team
    let finalTeamId = teamId;
    if (!finalTeamId) {
      const teams = await teamsService.getTeamsByCoach(coachId);
      if (teams.length === 0) {
        throw new Error('Coach has no teams. Create a team first.');
      }
      finalTeamId = teams[0].id;
    }

    // Generate transcript with keypoints
    const { transcript, keypoints } = generateTimeoutTranscriptWithTimestamps();
    const durationSeconds = 35; // Approximate duration
    
    // Use Groq to summarize the transcript
    let summary = '';
    try {
      summary = await groqService.summarizeTranscript(transcript);
    } catch (error) {
      console.warn('Failed to generate summary, using fallback:', error);
      summary = 'Timeout discussion focused on defensive adjustments and offensive execution in final minutes.';
    }
    
    // Create a placeholder audio URL (in real scenario, this would be from Supabase Storage)
    const audioUrl = `https://placeholder-audio-url.com/recording-${Date.now()}.wav`;

    // Use specific date or current date
    const timestamp = specificDate ? specificDate.toISOString() : new Date().toISOString();

    const recording = await recordingsService.createRecording({
      team_id: finalTeamId,
      coach_id: coachId,
      session_id: null,
      type: 'timeout',
      audio_url: audioUrl,
      transcript: transcript,
      duration_seconds: durationSeconds,
      timestamp: timestamp,
      metadata: {
        generated: true,
        summary: summary,
        keypoints: keypoints,
        markers: keypoints.map(kp => kp.timestamp),
      },
    });

    return recording;
  } catch (error) {
    console.error('Error creating fake recording:', error);
    throw error;
  }
}
