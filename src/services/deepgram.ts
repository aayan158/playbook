// Deepgram API service
// This will be implemented later for audio transcription

const DEEPGRAM_API_KEY = import.meta.env.VITE_DEEPGRAM_API_KEY || '';

export const deepgramService = {
  // Placeholder for future Deepgram integration
  // Will be used for transcribing coaching session audio
  
  getApiKey() {
    return DEEPGRAM_API_KEY;
  },
  
  // TODO: Implement transcription functionality
  // async transcribeAudio(audioFile: File) {
  //   // Implementation coming soon
  // }
};
