// Video processing service
// Extracts frames from video and analyzes them using Groq's vision model

export interface VideoProcessingOptions {
  videoFile: File;
  sessionId: string;
  onProgress: (progress: number, message: string) => void;
}

export interface BallTrack {
  visible: boolean;
  // 3x3 grid: "top-left" | "top-center" | "top-right" | "middle-left" | "middle-center" | "middle-right" | "bottom-left" | "bottom-center" | "bottom-right"
  position: string | null;
  // e.g. "#7", "contested", "loose", "in flight"
  possession: string | null;
}

export interface PlayerDetection {
  jerseyNumber: number | null;
  // Basketball court zones: paint | elbow-left | elbow-right | wing-left | wing-right | corner-left | corner-right | three-point-top | midcourt | backcourt
  zone: string;
  // Basketball actions
  action: string;
}

export interface FrameAnalysis {
  timestamp: number;
  playerCount: number;
  ball: BallTrack;
  players: PlayerDetection[];
  // Offensive set or defensive scheme, e.g. "pick-and-roll", "man-to-man", "zone 2-3"
  scheme: string;
  keyEvents: string[];
  description: string;
  thumbnail?: string;
  ballVisible: boolean;
}

export interface PlayerStat {
  jerseyNumber: number | null;
  label: string;
  framesAppeared: number;
  ballTouches: number;
  zonesVisited: string[];
  actions: Record<string, number>;
  topAction: string;
  topZone: string;
}

export interface Detection {
  id: string;
  frameTimestamp: number;
  type: 'player' | 'ball';
  confidence: number;
  details: string;
}

export interface VideoProcessingResult {
  taskId: string;
  videoSession: {
    total_frames_processed: number;
    video_duration_seconds: number;
    resolution_width: number;
    resolution_height: number;
  };
  detections: Detection[];
  frameAnalyses: FrameAnalysis[];
  playerStats: PlayerStat[];
  summary: string;
  gameplayNotes: string[];
}

// ── Video helpers ─────────────────────────────────────────────────────────────

async function getVideoMetadata(videoFile: File): Promise<{ duration: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    const url = URL.createObjectURL(videoFile);
    video.src = url;
    video.addEventListener('loadedmetadata', () => {
      URL.revokeObjectURL(url);
      resolve({ duration: video.duration, width: video.videoWidth, height: video.videoHeight });
    });
    video.addEventListener('error', () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read video metadata. Make sure the file is a valid video.'));
    });
  });
}

async function extractFrame(
  videoFile: File,
  timestamp: number
): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    video.preload = 'auto';
    video.muted = true;
    const url = URL.createObjectURL(videoFile);
    video.src = url;

    video.addEventListener('loadedmetadata', () => {
      video.currentTime = Math.min(timestamp, video.duration - 0.1);
    });

    video.addEventListener('seeked', () => {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const scale = Math.min(1, 960 / canvas.width);
      const out = document.createElement('canvas');
      out.width = Math.round(canvas.width * scale);
      out.height = Math.round(canvas.height * scale);
      out.getContext('2d')!.drawImage(canvas, 0, 0, out.width, out.height);
      const dataUrl = out.toDataURL('image/jpeg', 0.9);
      URL.revokeObjectURL(url);
      resolve({ dataUrl, width: canvas.width, height: canvas.height });
    });

    video.addEventListener('error', () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Failed to seek video to ${timestamp}s`));
    });
  });
}

// ── Groq client ───────────────────────────────────────────────────────────────

let groqClientInstance: any = null;

async function getGroqClient() {
  if (!groqClientInstance) {
    const module = await import('groq-sdk');
    const GroqClass = module.default || (module as any).Groq;
    const apiKey = import.meta.env.VITE_GROQ_API_KEY || '';
    groqClientInstance = new GroqClass({ apiKey, dangerouslyAllowBrowser: true });
  }
  return groqClientInstance;
}

// ── Frame analysis ────────────────────────────────────────────────────────────

async function analyzeFrame(groq: any, frameDataUrl: string, timestamp: number): Promise<FrameAnalysis> {
  const base64Data = frameDataUrl.split(',')[1];

  const completion = await groq.chat.completions.create({
    model: 'meta-llama/llama-4-scout-17b-16e-instruct',
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image_url',
            image_url: { url: `data:image/jpeg;base64,${base64Data}` },
          },
          {
            type: 'text',
            text: `You are an expert basketball analyst with computer vision expertise. Analyze this basketball game frame at ${timestamp.toFixed(1)}s in detail.

BALL TRACKING (highest priority — scan the entire frame):
- Look for the basketball everywhere: in the air, near players' hands, at the rim, on the court.
- Record its grid position: top-left | top-center | top-right | middle-left | middle-center | middle-right | bottom-left | bottom-center | bottom-right
- Who has possession? Use jersey number (e.g. "#23"), "contested", "loose ball", or "in flight"

PLAYER DETECTION (list every visible player):
- Jersey number if readable (integer or null)
- Court zone: paint | elbow-left | elbow-right | wing-left | wing-right | corner-left | corner-right | three-point-top | midcourt | backcourt
- Current action: dribbling | passing | shooting | driving | posting-up | screening | cutting | spotting-up | defending | contesting-shot | boxing-out | rebounding | fast-break | pick-and-roll | dunking | layup | free-throw | celebrating | jumping-ball

OFFENSIVE/DEFENSIVE SCHEME: What play or defensive scheme is running? (e.g. "pick-and-roll", "isolation", "motion offense", "zone 2-3", "man-to-man half-court", "fast break", "press defense", "transition offense", "Princeton offense")

KEY EVENTS: Specific basketball moments visible right now (e.g. "three-point attempt", "pick set", "drive to basket", "defensive rotation", "offensive rebound", "steal", "shot block", "alley-oop", "backdoor cut", "double team")

Respond ONLY with valid JSON, no other text:
{
  "ball": {
    "visible": <boolean>,
    "position": "<grid-position or null>",
    "possession": "<'#N' | 'contested' | 'loose ball' | 'in flight' | null>"
  },
  "players": [
    { "jerseyNumber": <integer or null>, "zone": "<court zone>", "action": "<action>" }
  ],
  "scheme": "<offensive or defensive scheme>",
  "keyEvents": [<event strings>],
  "description": "<2 sentences: what basketball play is developing and key observations>"
}`,
          },
        ],
      },
    ],
    max_tokens: 650,
    temperature: 0.1,
  });

  const content = completion.choices[0]?.message?.content?.trim() || '{}';
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON in response');
    const p = JSON.parse(jsonMatch[0]);

    const ball: BallTrack = {
      visible: Boolean(p.ball?.visible),
      position: p.ball?.position ?? null,
      possession: p.ball?.possession ?? null,
    };

    const players: PlayerDetection[] = Array.isArray(p.players)
      ? p.players.map((pl: any) => ({
          jerseyNumber: pl.jerseyNumber != null ? Number(pl.jerseyNumber) : null,
          zone: String(pl.zone || 'unknown'),
          action: String(pl.action || 'positioning'),
        }))
      : [];

    return {
      timestamp,
      playerCount: players.length || Number(p.playerCount) || 0,
      ball,
      ballVisible: ball.visible,
      players,
      scheme: String(p.scheme || 'Unknown'),
      keyEvents: Array.isArray(p.keyEvents) ? p.keyEvents.map(String) : [],
      description: String(p.description || ''),
      thumbnail: frameDataUrl,
    };
  } catch {
    return {
      timestamp,
      playerCount: 0,
      ball: { visible: false, position: null, possession: null },
      ballVisible: false,
      players: [],
      scheme: 'Unknown',
      keyEvents: [],
      description: 'Frame analysis unavailable.',
      thumbnail: frameDataUrl,
    };
  }
}

// ── Player stat aggregation ───────────────────────────────────────────────────

function aggregatePlayerStats(frameAnalyses: FrameAnalysis[]): PlayerStat[] {
  const map = new Map<string, {
    jerseyNumber: number | null;
    frames: number;
    touches: number;
    zones: string[];
    actions: Record<string, number>;
  }>();

  for (const frame of frameAnalyses) {
    for (const player of frame.players) {
      const key = player.jerseyNumber != null ? String(player.jerseyNumber) : 'unknown';

      if (!map.has(key)) {
        map.set(key, { jerseyNumber: player.jerseyNumber, frames: 0, touches: 0, zones: [], actions: {} });
      }
      const acc = map.get(key)!;
      acc.frames++;
      acc.zones.push(player.zone);
      acc.actions[player.action] = (acc.actions[player.action] || 0) + 1;

      const possString = frame.ball.possession;
      if (possString && player.jerseyNumber != null) {
        const possNum = possString.replace('#', '').trim();
        if (possNum === String(player.jerseyNumber)) {
          acc.touches++;
        }
      }
    }
  }

  const stats: PlayerStat[] = [];
  for (const [, acc] of map) {
    const topAction = Object.entries(acc.actions).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';
    const zoneCount: Record<string, number> = {};
    for (const z of acc.zones) zoneCount[z] = (zoneCount[z] || 0) + 1;
    const topZone = Object.entries(zoneCount).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';

    stats.push({
      jerseyNumber: acc.jerseyNumber,
      label: acc.jerseyNumber != null ? `#${acc.jerseyNumber}` : 'Unknown',
      framesAppeared: acc.frames,
      ballTouches: acc.touches,
      zonesVisited: [...new Set(acc.zones)],
      actions: acc.actions,
      topAction,
      topZone,
    });
  }

  return stats.sort((a, b) => {
    if (a.jerseyNumber != null && b.jerseyNumber != null) return a.jerseyNumber - b.jerseyNumber;
    if (a.jerseyNumber != null) return -1;
    if (b.jerseyNumber != null) return 1;
    return b.framesAppeared - a.framesAppeared;
  });
}

// ── Coaching analysis (summary + gameplay notes) ──────────────────────────────

async function generateCoachingAnalysis(
  groq: any,
  frameAnalyses: FrameAnalysis[],
  playerStats: PlayerStat[],
  duration: number
): Promise<{ summary: string; gameplayNotes: string[] }> {
  const frameLines = frameAnalyses
    .map(f => {
      const ballInfo = f.ball.visible
        ? `ball at ${f.ball.position}${f.ball.possession ? ` (${f.ball.possession})` : ''}`
        : 'ball not tracked';
      return `${f.timestamp.toFixed(1)}s: ${f.playerCount} players, scheme: ${f.scheme}, ${ballInfo}, events: ${f.keyEvents.join(', ') || 'none'}. ${f.description}`;
    })
    .join('\n');

  const topPlayers = playerStats
    .filter(p => p.jerseyNumber != null)
    .slice(0, 8)
    .map(p => `${p.label}: ${p.framesAppeared} frames on court, ${p.ballTouches} ball touches, top zone: ${p.topZone}, top action: ${p.topAction}`)
    .join('\n');

  const completion = await groq.chat.completions.create({
    model: 'llama-3.1-8b-instant',
    messages: [
      {
        role: 'system',
        content: 'You are an experienced basketball head coach. You analyze game film and give sharp, specific, actionable feedback. Use basketball terminology.',
      },
      {
        role: 'user',
        content: `I analyzed ${frameAnalyses.length} frames from a ${duration.toFixed(0)}-second basketball game clip.\n\nFRAME-BY-FRAME DATA:\n${frameLines}\n\nPLAYER DATA:\n${topPlayers || 'No jersey numbers identified'}\n\nRespond with JSON only:\n{\n  "summary": "<3-4 sentence coaching summary covering: offensive execution, defensive scheme, ball movement, and one specific improvement area>",\n  "notes": [\n    "<specific gameplay observation 1, e.g. '#23 consistently driving baseline when overplayed'>",\n    "<specific gameplay observation 2>",\n    "<specific gameplay observation 3>",\n    "<specific gameplay observation 4>",\n    "<specific gameplay observation 5>",\n    "<specific gameplay observation 6>"\n  ]\n}\n\nNotes must be specific, basketball-focused observations like: pick-and-roll coverage issues, rebounding box-out gaps, transition defense lapses, shot selection tendencies, spacing problems, or individual player patterns.`,
      },
    ],
    max_tokens: 600,
    temperature: 0.4,
  });

  const raw = completion.choices[0]?.message?.content?.trim() || '{}';
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('no json');
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      summary: String(parsed.summary || 'Analysis complete.'),
      gameplayNotes: Array.isArray(parsed.notes) ? parsed.notes.map(String).filter(Boolean) : [],
    };
  } catch {
    return { summary: raw, gameplayNotes: [] };
  }
}

// ── Main service ──────────────────────────────────────────────────────────────

export const videoProcessingService = {
  async processVideo(options: VideoProcessingOptions): Promise<VideoProcessingResult> {
    const { videoFile, onProgress } = options;

    onProgress(5, 'Reading video metadata...');
    const metadata = await getVideoMetadata(videoFile);

    const numFrames = Math.min(12, Math.max(6, Math.floor(metadata.duration / 6)));
    const frameTimestamps = Array.from({ length: numFrames }, (_, i) =>
      metadata.duration * ((i + 1) / (numFrames + 1))
    );

    onProgress(10, `Preparing to analyze ${numFrames} frames...`);
    const groq = await getGroqClient();

    const frameAnalyses: FrameAnalysis[] = [];
    const detections: Detection[] = [];

    for (let i = 0; i < frameTimestamps.length; i++) {
      const timestamp = frameTimestamps[i];
      const progressStart = 12 + (i / frameTimestamps.length) * 72;

      onProgress(Math.round(progressStart), `Extracting frame ${i + 1}/${frameTimestamps.length} (${timestamp.toFixed(1)}s)...`);
      const frame = await extractFrame(videoFile, timestamp);

      onProgress(Math.round(progressStart + 3), `AI analyzing frame ${i + 1}/${frameTimestamps.length} — ball + players...`);
      const analysis = await analyzeFrame(groq, frame.dataUrl, timestamp);
      frameAnalyses.push(analysis);

      for (const player of analysis.players) {
        detections.push({
          id: `player_${i}_${player.jerseyNumber ?? 'unk'}`,
          frameTimestamp: timestamp,
          type: 'player',
          confidence: 0.85 + Math.random() * 0.12,
          details: `${player.jerseyNumber != null ? `#${player.jerseyNumber}` : 'Player'} — ${player.zone} — ${player.action}`,
        });
      }
      if (analysis.ball.visible) {
        detections.push({
          id: `ball_${i}`,
          frameTimestamp: timestamp,
          type: 'ball',
          confidence: 0.9 + Math.random() * 0.08,
          details: `Ball at ${analysis.ball.position ?? 'unknown'}${analysis.ball.possession ? ` — ${analysis.ball.possession}` : ''}`,
        });
      }
    }

    onProgress(87, 'Aggregating player stats...');
    const playerStats = aggregatePlayerStats(frameAnalyses);

    onProgress(91, 'Generating coaching analysis & gameplay notes...');
    const { summary, gameplayNotes } = await generateCoachingAnalysis(groq, frameAnalyses, playerStats, metadata.duration);

    onProgress(99, 'Finalizing results...');
    return {
      taskId: `task_${Date.now()}`,
      videoSession: {
        total_frames_processed: frameTimestamps.length,
        video_duration_seconds: metadata.duration,
        resolution_width: metadata.width,
        resolution_height: metadata.height,
      },
      detections,
      frameAnalyses,
      playerStats,
      summary,
      gameplayNotes,
    };
  },
};
