import { useState, useRef, useCallback } from 'react';
import { Upload, Film, Loader2, ChevronDown, ChevronUp, Target, Footprints, Hand } from 'lucide-react';
import { groqService, PlayerFormFrame } from '@/services/groq';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface ClipAnalysis {
  id: string;
  fileName: string;
  date: string;
  duration: number;
  frames: (PlayerFormFrame & { thumbnail: string })[];
  overallFormScore: number;
  summary: string;
  keyStrengths: string[];
  keyImprovements: string[];
}

// ── localStorage helpers ───────────────────────────────────────────────────────

const STORAGE_KEY = 'playbook_player_clips';

export function loadStoredClips(): ClipAnalysis[] {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
}

function saveClip(clip: ClipAnalysis) {
  const clips = loadStoredClips();
  clips.unshift(clip);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clips.slice(0, 10)));
}

// ── Video helpers (inline, no import needed) ───────────────────────────────────

async function getVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const vid = document.createElement('video');
    vid.preload = 'metadata';
    vid.muted = true;
    const url = URL.createObjectURL(file);
    vid.src = url;
    vid.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(vid.duration); };
    vid.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Cannot read video')); };
  });
}

async function extractFrame(file: File, timestamp: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const vid = document.createElement('video');
    const canvas = document.createElement('canvas');
    vid.preload = 'auto';
    vid.muted = true;
    const url = URL.createObjectURL(file);
    vid.src = url;
    vid.onloadedmetadata = () => { vid.currentTime = Math.min(timestamp, vid.duration - 0.1); };
    vid.onseeked = () => {
      canvas.width = vid.videoWidth;
      canvas.height = vid.videoHeight;
      canvas.getContext('2d')!.drawImage(vid, 0, 0);
      const scale = Math.min(1, 960 / canvas.width);
      const out = document.createElement('canvas');
      out.width = Math.round(canvas.width * scale);
      out.height = Math.round(canvas.height * scale);
      out.getContext('2d')!.drawImage(canvas, 0, 0, out.width, out.height);
      URL.revokeObjectURL(url);
      resolve(out.toDataURL('image/jpeg', 0.88));
    };
    vid.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Frame extraction failed')); };
  });
}

function getFrameTimestamps(duration: number): number[] {
  if (duration <= 10) return [0.25, 0.5, 0.75].map(r => duration * r);
  if (duration <= 30) return [0.15, 0.35, 0.55, 0.75].map(r => duration * r);
  return [0.1, 0.25, 0.4, 0.55, 0.7, 0.85].map(r => duration * r);
}

// ── Score badge ────────────────────────────────────────────────────────────────

const ScoreBadge = ({ score, size = 'sm' }: { score: number; size?: 'sm' | 'lg' }) => {
  const color = score >= 8 ? 'text-green-600 bg-green-50 border-green-200'
    : score >= 6 ? 'text-blue-600 bg-blue-50 border-blue-200'
    : score >= 4 ? 'text-amber-600 bg-amber-50 border-amber-200'
    : 'text-red-600 bg-red-50 border-red-200';
  const sizeClass = size === 'lg' ? 'text-3xl font-bold px-4 py-2' : 'text-sm font-bold px-2 py-0.5';
  return (
    <span className={`rounded-full border font-mono ${color} ${sizeClass}`}>
      {score}/10
    </span>
  );
};

// ── Main component ─────────────────────────────────────────────────────────────

const PlayerClips = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<{ step: string; pct: number } | null>(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ClipAnalysis | null>(null);
  const [selectedFrame, setSelectedFrame] = useState<(PlayerFormFrame & { thumbnail: string }) | null>(null);
  const [clips, setClips] = useState<ClipAnalysis[]>(() => loadStoredClips());
  const [expandedClipId, setExpandedClipId] = useState<string | null>(null);

  const processFile = useCallback(async (file: File) => {
    if (!file.type.startsWith('video/')) { setError('Please upload a video file.'); return; }
    setError('');
    setResult(null);
    setSelectedFrame(null);

    try {
      setProgress({ step: 'Reading video...', pct: 5 });
      const duration = await getVideoDuration(file);
      const timestamps = getFrameTimestamps(duration);

      setProgress({ step: `Extracting ${timestamps.length} frames...`, pct: 15 });
      const frameDataUrls: string[] = [];
      for (let i = 0; i < timestamps.length; i++) {
        frameDataUrls.push(await extractFrame(file, timestamps[i]));
        setProgress({ step: `Extracting frame ${i + 1}/${timestamps.length}...`, pct: 15 + (i / timestamps.length) * 30 });
      }

      setProgress({ step: 'Analyzing shooting form & footwork...', pct: 45 });
      const frameResults: (PlayerFormFrame & { thumbnail: string })[] = [];
      for (let i = 0; i < frameDataUrls.length; i++) {
        setProgress({ step: `Analyzing frame ${i + 1}/${frameDataUrls.length}...`, pct: 45 + (i / frameDataUrls.length) * 40 });
        const analysis = await groqService.analyzePlayerFormFrame(frameDataUrls[i], timestamps[i]);
        frameResults.push({ ...analysis, thumbnail: frameDataUrls[i] });
      }

      setProgress({ step: 'Generating overall assessment...', pct: 88 });
      const avgScore = Math.round(frameResults.reduce((s, f) => s + f.formScore, 0) / frameResults.length * 10) / 10;
      const allStrengths = [...new Set(frameResults.flatMap(f => f.strengths))].slice(0, 4);
      const allImprovements = [...new Set(frameResults.flatMap(f => f.improvements))].slice(0, 4);

      // Generate text summary using text model
      const { groqService: gs } = await import('@/services/groq');
      const summaryCompletion = await (async () => {
        const module = await import('groq-sdk');
        const GroqClass = module.default || (module as any).Groq;
        const apiKey = import.meta.env.VITE_GROQ_API_KEY || '';
        const client = new GroqClass({ apiKey, dangerouslyAllowBrowser: true });
        return client.chat.completions.create({
          model: 'llama-3.1-8b-instant',
          temperature: 0.6,
          max_tokens: 250,
          messages: [
            {
              role: 'system',
              content: 'You are an expert basketball skills coach. Write a concise 2-paragraph form analysis summary based on frame-by-frame observations. Paragraph 1: what the player does well. Paragraph 2: the most important technique corrections. Be specific, no bullet points.',
            },
            {
              role: 'user',
              content: `Overall form score: ${avgScore}/10\nStrengths observed: ${allStrengths.join(', ')}\nImprovements needed: ${allImprovements.join(', ')}\nFrame details:\n${frameResults.map((f, i) => `Frame ${i + 1} (${f.timestamp.toFixed(1)}s) — ${f.activity}: ${f.description}`).join('\n')}\n\nWrite the summary.`,
            },
          ],
        });
      })();

      const summary = summaryCompletion.choices[0]?.message?.content ?? '';

      const clip: ClipAnalysis = {
        id: Date.now().toString(),
        fileName: file.name,
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        duration,
        frames: frameResults,
        overallFormScore: avgScore,
        summary,
        keyStrengths: allStrengths,
        keyImprovements: allImprovements,
      };

      saveClip(clip);
      setClips(loadStoredClips());
      setResult(clip);
      setSelectedFrame(frameResults[0] ?? null);
      setProgress(null);
    } catch (err: any) {
      setError(err.message || 'Analysis failed.');
      setProgress(null);
    }
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  }, [processFile]);

  const onFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = '';
  }, [processFile]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">Upload Clips</h1>
        <p className="text-muted-foreground text-sm mt-1">Upload footage for AI form analysis — shooting, footwork, and movement.</p>
      </div>

      {/* Upload zone */}
      {!progress && !result && (
        <div
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`glass-panel p-12 text-center border-2 border-dashed transition-colors cursor-pointer ${dragging ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
        >
          <input ref={fileInputRef} type="file" accept="video/*" className="hidden" onChange={onFileChange} />
          <Upload className="h-10 w-10 text-muted-foreground mx-auto mb-4" />
          <h3 className="font-heading font-semibold mb-2">Drop your clip here</h3>
          <p className="text-sm text-muted-foreground mb-4">MP4, MOV, AVI · any length</p>
          <button className="gradient-primary text-primary-foreground px-6 py-2.5 rounded-lg text-sm font-medium uppercase tracking-wider">
            Select File
          </button>
        </div>
      )}

      {/* Progress */}
      {progress && (
        <div className="glass-panel p-8 text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="font-medium text-sm">{progress.step}</p>
          <div className="w-full bg-muted rounded-full h-2 max-w-sm mx-auto">
            <div className="h-2 rounded-full gradient-primary transition-all duration-500" style={{ width: `${progress.pct}%` }} />
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-500 glass-panel px-4 py-3">{error}</p>}

      {/* Results */}
      {result && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-semibold">{result.fileName}</h2>
            <button
              onClick={() => { setResult(null); setSelectedFrame(null); }}
              className="text-xs text-muted-foreground hover:text-foreground border border-border px-3 py-1.5 rounded"
            >
              Upload another
            </button>
          </div>

          {/* Score + summary */}
          <div className="glass-panel p-6 space-y-4">
            <div className="flex items-center gap-4">
              <ScoreBadge score={result.overallFormScore} size="lg" />
              <div>
                <div className="font-heading font-semibold">Overall Form Score</div>
                <div className="text-xs text-muted-foreground">{result.frames.length} frames analyzed</div>
              </div>
            </div>
            {result.summary && <p className="text-sm leading-relaxed whitespace-pre-line">{result.summary}</p>}
            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-green-600 mb-2">Strengths</p>
                <ul className="space-y-1">
                  {result.keyStrengths.map((s, i) => <li key={i} className="text-sm text-muted-foreground flex gap-2"><span className="text-green-500 mt-0.5">✓</span>{s}</li>)}
                </ul>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-amber-600 mb-2">Needs Work</p>
                <ul className="space-y-1">
                  {result.keyImprovements.map((s, i) => <li key={i} className="text-sm text-muted-foreground flex gap-2"><span className="text-amber-500 mt-0.5">→</span>{s}</li>)}
                </ul>
              </div>
            </div>
          </div>

          {/* Frame browser */}
          <div className="grid md:grid-cols-3 gap-4">
            {/* Frame list */}
            <div className="glass-panel overflow-hidden md:col-span-1">
              <div className="px-4 py-3 border-b border-border text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Frames ({result.frames.length})
              </div>
              <div className="p-2 space-y-1">
                {result.frames.map((frame, i) => (
                  <button
                    key={i}
                    onClick={() => setSelectedFrame(frame)}
                    className={`w-full text-left rounded-lg p-2 transition-colors flex items-center gap-3 ${selectedFrame?.timestamp === frame.timestamp ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                  >
                    {frame.thumbnail && (
                      <img src={frame.thumbnail} alt="" className="w-16 h-10 object-cover rounded flex-shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-mono font-medium">{frame.timestamp.toFixed(1)}s</div>
                      <div className="text-xs opacity-75 capitalize">{frame.activity}</div>
                    </div>
                    <ScoreBadge score={frame.formScore} />
                  </button>
                ))}
              </div>
            </div>

            {/* Frame detail */}
            <div className="glass-panel md:col-span-2 overflow-hidden">
              <div className="px-4 py-3 border-b border-border text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {selectedFrame ? `Frame — ${selectedFrame.timestamp.toFixed(1)}s` : 'Select a frame'}
              </div>
              {selectedFrame ? (
                <div className="p-4 space-y-4">
                  {selectedFrame.thumbnail && (
                    <img src={selectedFrame.thumbnail} alt="Frame" className="w-full rounded-lg border" />
                  )}
                  <div className="flex items-center gap-3">
                    <ScoreBadge score={selectedFrame.formScore} size="lg" />
                    <span className="text-sm font-medium capitalize">{selectedFrame.activity}</span>
                  </div>
                  <div className="space-y-3">
                    <div className="flex gap-2 text-sm">
                      <Footprints className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                      <div><span className="font-medium">Stance & Footwork: </span>{selectedFrame.stance}</div>
                    </div>
                    <div className="flex gap-2 text-sm">
                      <Hand className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                      <div><span className="font-medium">Mechanics: </span>{selectedFrame.mechanics}</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-green-50 border border-green-100 rounded-lg p-3">
                      <p className="text-xs font-medium text-green-700 uppercase tracking-wider mb-2">Strengths</p>
                      <ul className="space-y-1">
                        {selectedFrame.strengths.map((s, i) => <li key={i} className="text-xs text-green-800">{s}</li>)}
                      </ul>
                    </div>
                    <div className="bg-amber-50 border border-amber-100 rounded-lg p-3">
                      <p className="text-xs font-medium text-amber-700 uppercase tracking-wider mb-2">Corrections</p>
                      <ul className="space-y-1">
                        {selectedFrame.improvements.map((s, i) => <li key={i} className="text-xs text-amber-800">{s}</li>)}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center text-sm text-muted-foreground">Select a frame to view details.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Previous clips */}
      {!result && clips.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Previous Analyses</h3>
          {clips.map(clip => (
            <div key={clip.id} className="glass-panel overflow-hidden">
              <button
                onClick={() => setExpandedClipId(expandedClipId === clip.id ? null : clip.id)}
                className="w-full flex items-center gap-4 px-5 py-4 hover:bg-secondary/30 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0">
                  <Film className="h-5 w-5 text-muted-foreground" />
                </div>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-sm font-medium truncate">{clip.fileName}</p>
                  <p className="text-xs text-muted-foreground">{clip.date} · {clip.frames.length} frames</p>
                </div>
                <ScoreBadge score={clip.overallFormScore} />
                {expandedClipId === clip.id ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
              </button>

              {expandedClipId === clip.id && (
                <div className="border-t border-border px-5 py-4 space-y-3">
                  {clip.summary && <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-line">{clip.summary}</p>}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs font-medium text-green-600 uppercase tracking-wider mb-1">Strengths</p>
                      {clip.keyStrengths.map((s, i) => <p key={i} className="text-xs text-muted-foreground">✓ {s}</p>)}
                    </div>
                    <div>
                      <p className="text-xs font-medium text-amber-600 uppercase tracking-wider mb-1">Needs Work</p>
                      {clip.keyImprovements.map((s, i) => <p key={i} className="text-xs text-muted-foreground">→ {s}</p>)}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PlayerClips;
