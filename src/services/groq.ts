// Lazy load Groq SDK to prevent initialization errors
let GroqClass: any = null;
let groq: any = null;

const initializeGroq = async () => {
  if (!GroqClass) {
    try {
      // Import Groq SDK - it exports both default and named Groq
      const module = await import('groq-sdk');
      
      // Log module structure for debugging
      console.log('Groq module keys:', Object.keys(module));
      console.log('Has default:', !!module.default);
      console.log('Has Groq:', !!(module as any).Groq);
      
      // Try default first, then named Groq export
      GroqClass = module.default || (module as any).Groq;
      
      if (!GroqClass) {
        console.error('Groq module structure:', Object.keys(module));
        throw new Error('Groq SDK class not found in module exports');
      }
      
      if (typeof GroqClass !== 'function') {
        console.error('GroqClass type:', typeof GroqClass);
        throw new Error('Groq SDK export is not a constructor function');
      }
      
      console.log('Groq class loaded successfully');
    } catch (error: any) {
      console.error('Failed to load Groq SDK:', error);
      console.error('Error details:', error.message);
      if (error.stack) console.error('Stack:', error.stack);
      throw new Error(`Groq SDK not available: ${error.message}`);
    }
  }
  
  if (!groq) {
    try {
      const apiKey = import.meta.env.VITE_GROQ_API_KEY || '';
      
      if (!apiKey || apiKey === 'your_groq_api_key_here') {
        throw new Error('Groq API key is missing or not configured');
      }
      
      console.log('Initializing Groq client with API key (length:', apiKey.length, ')');
      
      // Initialize Groq client
      // Note: dangerouslyAllowBrowser is required for browser environments
      // The API key is already exposed in the client-side code, so this is expected
      groq = new GroqClass({
        apiKey: apiKey,
        dangerouslyAllowBrowser: true,
      });
      
      if (!groq) {
        throw new Error('Groq constructor returned null/undefined');
      }
      
      console.log('Groq client initialized successfully');
    } catch (error: any) {
      console.error('Failed to initialize Groq client:', error);
      console.error('Error details:', error.message);
      if (error.stack) console.error('Stack:', error.stack);
      throw new Error(`Failed to initialize Groq client: ${error.message}`);
    }
  }
  
  return groq;
};

export interface PlayerFormFrame {
  timestamp: number;
  activity: string;
  stance: string;
  mechanics: string;
  formScore: number;
  strengths: string[];
  improvements: string[];
  description: string;
}

export interface ClipSummary {
  fileName: string;
  date: string;
  overallFormScore: number;
  keyStrengths: string[];
  keyImprovements: string[];
}

export interface ChatContext {
  userRole: 'coach' | 'player';
  userName?: string;
  teams?: Array<{ id: string; name: string; playersCount?: number }>;
  players?: Array<{ name: string; jerseyNumber?: number; position?: string; score?: number }>;
  sessions?: Array<{ type: string; date: string; duration: number; playersCount?: number }>;
  feedback?: Array<{ playerName: string; content: string; type: string; date: string }>;
  stats?: Array<{ label: string; value: string }>;
  announcements?: Array<{ title: string; content: string; date: string }>;
}

export const groqService = {
  async analyzePlayerFormFrame(frameDataUrl: string, timestamp: number): Promise<PlayerFormFrame> {
    const groqClient = await initializeGroq();
    const base64Data = frameDataUrl.split(',')[1];

    const completion = await groqClient.chat.completions.create({
      model: 'meta-llama/llama-4-scout-17b-16e-instruct',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64Data}` } },
            {
              type: 'text',
              text: `You are an expert basketball skills coach analyzing a player's individual technique at ${timestamp.toFixed(1)}s.

ANALYZE THE PLAYER'S FORM:
1. What is the player doing? (shooting | dribbling | defending | cutting | post-move | passing | general)
2. Footwork & stance: foot width, balance, base, pivot mechanics
3. Body mechanics: knee bend, hip position, core posture, head alignment
4. Arm/hand mechanics: elbow, hand placement, extension, follow-through (if shooting)
5. Form score 1-10 compared to proper basketball technique

Be specific. Rate against proper basketball form standards.

Respond ONLY with valid JSON:
{
  "activity": "<shooting|dribbling|defending|cutting|post-move|passing|general>",
  "stance": "<2-sentence description of footwork and stance>",
  "mechanics": "<2-sentence description of arm/body mechanics>",
  "formScore": <1-10>,
  "strengths": ["<specific strength>", "<specific strength>"],
  "improvements": ["<specific correction needed>", "<specific correction needed>"],
  "description": "<1-sentence overall observation>"
}`,
            },
          ],
        },
      ],
      max_tokens: 450,
      temperature: 0.1,
    });

    const content = completion.choices[0]?.message?.content ?? '{}';
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : {};

    return {
      timestamp,
      activity: parsed.activity || 'general',
      stance: parsed.stance || '',
      mechanics: parsed.mechanics || '',
      formScore: Math.min(10, Math.max(1, Number(parsed.formScore) || 5)),
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 3) : [],
      improvements: Array.isArray(parsed.improvements) ? parsed.improvements.slice(0, 3) : [],
      description: parsed.description || '',
    };
  },

  async generatePlayerAssessment(
    feedbackItems: Array<{ type: string; content: string; date: string }>,
    clipSummaries?: ClipSummary[]
  ): Promise<string> {
    const groqClient = await initializeGroq();

    const feedbackText = feedbackItems
      .map((f, i) => `${i + 1}. [${f.type.toUpperCase()}] ${f.content} (${f.date})`)
      .join('\n');

    const clipText = clipSummaries && clipSummaries.length > 0
      ? '\n\nVIDEO FORM ANALYSIS (from uploaded player clips):\n' + clipSummaries.map((c, i) =>
          `${i + 1}. "${c.fileName}" (${c.date}) — Form Score: ${c.overallFormScore}/10\n   Strengths: ${c.keyStrengths.join(', ')}\n   Needs work: ${c.keyImprovements.join(', ')}`
        ).join('\n')
      : '';

    const hasClips = clipSummaries && clipSummaries.length > 0;

    const completion = await groqClient.chat.completions.create({
      messages: [
        {
          role: 'system',
          content: `You are an expert basketball coach analyst. Based on coach feedback${hasClips ? ' and video form analysis' : ''} for a player, write a concise overall player assessment.
Structure your response in 3 short paragraphs:
1. Overall impression & strengths (2-3 sentences)${hasClips ? ' — reference both feedback and observed form' : ''}
2. Key areas for improvement (2-3 sentences)${hasClips ? ' — include specific technique corrections from the video' : ''}
3. Development outlook & encouragement (1-2 sentences)
Be specific, direct, and constructive. Do not use bullet points or headers — write in flowing prose.`,
        },
        {
          role: 'user',
          content: `Coach feedback:\n\n${feedbackText}${clipText}\n\nGenerate the overall player assessment.`,
        },
      ],
      model: 'llama-3.1-8b-instant',
      temperature: 0.65,
      max_tokens: 450,
    });

    return completion.choices[0]?.message?.content ?? 'Unable to generate assessment.';
  },

  async chat(messages: Array<{ role: 'user' | 'assistant'; content: string }>, context: ChatContext) {
    try {
      // Initialize Groq client lazily
      let groqClient;
      try {
        groqClient = await initializeGroq();
      } catch (initError: any) {
        console.error('Groq initialization error:', initError);
        throw new Error(`Failed to initialize Groq: ${initError.message}`);
      }
      
      if (!groqClient || !groqClient.chat) {
        throw new Error('Groq client is not properly initialized');
      }
      
      // Build context string from available data
      const contextPrompt = this.buildContextPrompt(context);
      
      // Add system message with context
      const systemMessage = {
        role: 'system' as const,
        content: `You are an AI assistant for a sports coaching platform called Playbook. ${contextPrompt}

IMPORTANT RULES:
- Only use information that is explicitly provided in the context above
- If data is missing (e.g., "no teams", "no sessions"), acknowledge this clearly
- Never make up or assume data that isn't provided
- Be helpful and specific based on what data is actually available
- If asked about something not in the context, say you don't have that information yet
- Keep responses concise and actionable`,
      };

      const completion = await groqClient.chat.completions.create({
        messages: [systemMessage, ...messages],
        model: 'llama-3.1-8b-instant', // Updated to currently available model
        temperature: 0.7,
        max_tokens: 1024,
      });

      return completion.choices[0]?.message?.content || 'Sorry, I could not generate a response.';
    } catch (error: any) {
      console.error('Groq API error:', error);
      console.error('Error stack:', error.stack);
      throw new Error(error.message || 'Failed to get AI response');
    }
  },

  async generateOverallRating(context: ChatContext): Promise<{ rating: number; explanation: string }> {
    try {
      const groqClient = await initializeGroq();
      
      // Build context summary for rating
      let ratingContext = `Player: ${context.userName || 'Player'}\n`;
      
      if (context.players && context.players.length > 0) {
        const player = context.players[0];
        ratingContext += `Position: ${player.position || 'Not specified'}\n`;
        if (player.score) {
          ratingContext += `Current Score: ${player.score}/100\n`;
        }
      }
      
      if (context.feedback && context.feedback.length > 0) {
        ratingContext += `\nCoach Feedback (${context.feedback.length} items):\n`;
        context.feedback.forEach((f, i) => {
          ratingContext += `${i + 1}. [${f.type.toUpperCase()}] ${f.content}\n`;
        });
      } else {
        ratingContext += '\nNo coach feedback available yet.\n';
      }
      
      if (context.sessions && context.sessions.length > 0) {
        ratingContext += `\nSessions Attended: ${context.sessions.length}\n`;
      } else {
        ratingContext += '\nNo sessions recorded yet.\n';
      }
      
      if (context.stats && context.stats.length > 0) {
        ratingContext += `\nStats: ${context.stats.map(s => `${s.label}: ${s.value}`).join(', ')}\n`;
      }

      const completion = await groqClient.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: `You are an expert sports coach evaluating a player's overall performance. Based on the available data (feedback, sessions, stats), provide:
1. An overall rating from 0-100 (as a number)
2. A brief 2-3 sentence explanation of the rating

Consider:
- Quality and quantity of coach feedback
- Session attendance and participation
- Performance trends
- Areas of strength and improvement

If data is limited, provide a conservative rating with explanation that more data is needed.

Respond ONLY with valid JSON:
{
  "rating": <0-100>,
  "explanation": "<2-3 sentence explanation>"
}`,
          },
          {
            role: 'user',
            content: `Player Data:\n${ratingContext}\n\nGenerate the overall rating.`,
          },
        ],
        model: 'llama-3.1-8b-instant',
        temperature: 0.3,
        max_tokens: 200,
      });

      const content = completion.choices[0]?.message?.content ?? '{"rating": 0, "explanation": "Unable to generate rating."}';
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { rating: 0, explanation: 'Unable to generate rating.' };

      return {
        rating: Math.min(100, Math.max(0, Number(parsed.rating) || 0)),
        explanation: parsed.explanation || 'Rating generated based on available data.',
      };
    } catch (error: any) {
      console.error('Error generating rating:', error);
      return {
        rating: 0,
        explanation: 'Unable to generate rating at this time. More data may be needed.',
      };
    }
  },

  async summarizeTranscript(transcript: string): Promise<string> {
    try {
      const groqClient = await initializeGroq();
      
      const completion = await groqClient.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: `You are an expert sports analyst. Summarize this coach timeout transcript in 2-3 concise sentences. Focus on the main tactical points, player instructions, and overall message. Be specific and clear.`,
          },
          {
            role: 'user',
            content: `Transcript:\n\n${transcript}\n\nProvide a concise summary.`,
          },
        ],
        model: 'llama-3.1-8b-instant',
        temperature: 0.3,
        max_tokens: 150,
      });

      return completion.choices[0]?.message?.content || 'Summary unavailable.';
    } catch (error: any) {
      console.error('Error summarizing transcript:', error);
      return 'Summary generation failed.';
    }
  },

  buildContextPrompt(context: ChatContext): string {
    let prompt = `You are helping a ${context.userRole === 'coach' ? 'coach' : 'player'} named ${context.userName || 'the user'}. `;

    if (context.userRole === 'coach') {
      prompt += '\n\nCOACH CONTEXT:\n';
      
      if (context.teams && context.teams.length > 0) {
        prompt += `Teams: ${context.teams.map(t => `${t.name}${t.playersCount ? ` (${t.playersCount} players)` : ''}`).join(', ')}\n`;
      } else {
        prompt += 'Teams: No teams have been created yet.\n';
      }

      if (context.players && context.players.length > 0) {
        prompt += `Players: ${context.players.map(p => `${p.name}${p.jerseyNumber ? ` (#${p.jerseyNumber})` : ''}${p.position ? ` - ${p.position}` : ''}${p.score ? ` (Score: ${p.score})` : ''}`).join(', ')}\n`;
      } else {
        prompt += 'Players: No players have been added yet.\n';
      }

      if (context.sessions && context.sessions.length > 0) {
        prompt += `Recent Sessions: ${context.sessions.map(s => `${s.type} on ${s.date} (${s.duration} min)${s.playersCount ? ` with ${s.playersCount} players` : ''}`).join(', ')}\n`;
      } else {
        prompt += 'Sessions: No sessions have been recorded yet.\n';
      }

      if (context.feedback && context.feedback.length > 0) {
        prompt += `Recent Feedback: ${context.feedback.slice(0, 5).map(f => `To ${f.playerName}: "${f.content}" (${f.type})`).join('; ')}\n`;
      } else {
        prompt += 'Feedback: No feedback has been given yet.\n';
      }

      if (context.stats && context.stats.length > 0) {
        prompt += `Stats: ${context.stats.map(s => `${s.label}: ${s.value}`).join(', ')}\n`;
      }
    } else {
      // Player context
      prompt += '\n\nPLAYER CONTEXT:\n';
      
      if (context.players && context.players.length > 0) {
        const player = context.players[0];
        prompt += `Player Info: ${player.name}${player.jerseyNumber ? `, Jersey #${player.jerseyNumber}` : ''}${player.position ? `, Position: ${player.position}` : ''}${player.score ? `, Current Score: ${player.score}` : ''}\n`;
      }

      if (context.feedback && context.feedback.length > 0) {
        prompt += `Recent Coach Feedback: ${context.feedback.slice(0, 5).map(f => `"${f.content}" (${f.type})`).join('; ')}\n`;
      } else {
        prompt += 'Feedback: No feedback from coach yet.\n';
      }

      if (context.sessions && context.sessions.length > 0) {
        prompt += `Recent Sessions: ${context.sessions.map(s => `${s.type} on ${s.date}`).join(', ')}\n`;
      } else {
        prompt += 'Sessions: No sessions recorded yet.\n';
      }

      if (context.stats && context.stats.length > 0) {
        prompt += `Stats: ${context.stats.map(s => `${s.label}: ${s.value}`).join(', ')}\n`;
      }

      if (context.announcements && context.announcements.length > 0) {
        prompt += `Team Announcements: ${context.announcements.slice(0, 3).map(a => `${a.title}: ${a.content}`).join('; ')}\n`;
      }
    }

    return prompt;
  },
};
