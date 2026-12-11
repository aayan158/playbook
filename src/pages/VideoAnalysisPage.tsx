// Video Analysis Page Component
// Step 1: Session details → Step 2: Upload & analyze → Step 3: Results

import React, { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { videoProcessingService, VideoProcessingResult, FrameAnalysis, PlayerStat } from '../services/videoProcessing';
import { sessionsService } from '../services/sessions';
import { teamsService } from '../services/teams';
import { supabase } from '@/lib/supabase';
import { Team } from '@/types/database';
import {
  Upload,
  AlertCircle,
  CheckCircle,
  Clock,
  FileVideo,
  Users,
  Eye,
  Activity,
  Zap,
  ChevronRight,
  ClipboardList,
} from 'lucide-react';

// ── Step 1 state ─────────────────────────────────────────────────────────────

interface SessionForm {
  teamId: string;
  opponentName: string;
  type: 'game' | 'practice';
  date: string;
  scoreHome: string;
  scoreAway: string;
}

// ── Processing state ──────────────────────────────────────────────────────────

interface ProcessingState {
  status: 'idle' | 'processing' | 'completed' | 'failed';
  progress: number;
  message: string;
}

// ── Component ─────────────────────────────────────────────────────────────────

export const VideoAnalysisPage: React.FC = () => {
  const navigate = useNavigate();

  // Step: 'session' | 'upload' | 'results'
  const [step, setStep] = useState<'session' | 'upload' | 'results'>('session');

  // Step 1
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(true);
  const [form, setForm] = useState<SessionForm>({
    teamId: '',
    opponentName: '',
    type: 'game',
    date: new Date().toISOString().split('T')[0],
    scoreHome: '',
    scoreAway: '',
  });
  const [formError, setFormError] = useState('');
  const [savedSessionId, setSavedSessionId] = useState<string | null>(null);

  // Step 2
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [processingState, setProcessingState] = useState<ProcessingState>({
    status: 'idle',
    progress: 0,
    message: '',
  });

  // Step 3
  const [result, setResult] = useState<VideoProcessingResult | null>(null);
  const [selectedFrame, setSelectedFrame] = useState<FrameAnalysis | null>(null);
  const [resultsTab, setResultsTab] = useState<'frames' | 'players' | 'ball'>('frames');

  // Load coach's teams on mount
  useEffect(() => {
    const load = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const coachTeams = await teamsService.getTeamsByCoach(user.id);
        setTeams(coachTeams);
        if (coachTeams.length > 0) {
          setForm(prev => ({ ...prev, teamId: coachTeams[0].id }));
        }
      } catch (err) {
        console.error('Failed to load teams:', err);
      } finally {
        setTeamsLoading(false);
      }
    };
    load();
  }, []);

  // ── Step 1: Save session ───────────────────────────────────────────────────

  const handleSaveSession = useCallback(async () => {
    setFormError('');
    if (!form.teamId) {
      setFormError('Please select your team.');
      return;
    }
    if (form.type === 'game' && !form.opponentName.trim()) {
      setFormError('Please enter the opponent name.');
      return;
    }
    if (
      form.type === 'game' &&
      (form.scoreHome === '' || form.scoreAway === '')
    ) {
      setFormError('Please enter the final score.');
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const basePayload = {
        team_id: form.teamId,
        coach_id: user.id,
        type: form.type,
        date: form.date,
        duration_minutes: 0,
      };

      let session;
      let columnsMissing = false;
      try {
        // Try with new columns first
        session = await sessionsService.createSession({
          ...basePayload,
          opponent_name: form.type === 'game' ? form.opponentName.trim() : null,
          score_home: form.type === 'game' && form.scoreHome !== '' ? Number(form.scoreHome) : null,
          score_away: form.type === 'game' && form.scoreAway !== '' ? Number(form.scoreAway) : null,
        });
      } catch (innerErr: any) {
        const msg: string = innerErr?.message ?? '';
        if (msg.includes('opponent_name') || msg.includes('score_home') || msg.includes('score_away') || msg.includes('schema cache')) {
          // Columns not added yet — create without them, warn the user
          session = await sessionsService.createSession(basePayload);
          columnsMissing = true;
        } else {
          throw innerErr;
        }
      }

      setSavedSessionId(session.id);
      if (columnsMissing) {
        setFormError(
          'Columns missing in DB — opponent/score not saved. Run in Supabase SQL editor:\n\nALTER TABLE sessions\n  ADD COLUMN IF NOT EXISTS opponent_name text,\n  ADD COLUMN IF NOT EXISTS score_home integer,\n  ADD COLUMN IF NOT EXISTS score_away integer;'
        );
        // Stay on step 1 so the user sees the message
        return;
      }
      setStep('upload');
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save session.');
    }
  }, [form]);

  // ── Step 2: Upload & analyze ───────────────────────────────────────────────

  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('video/')) {
      setSelectedFile(file);
    }
  }, []);

  const handleAnalyze = useCallback(async () => {
    if (!selectedFile) return;

    try {
      setProcessingState({ status: 'processing', progress: 0, message: 'Starting...' });

      const res = await videoProcessingService.processVideo({
        videoFile: selectedFile,
        sessionId: savedSessionId || 'demo',
        onProgress: (progress, message) => {
          setProcessingState({ status: 'processing', progress, message });
        },
      });

      // Update session with actual duration
      if (savedSessionId) {
        await sessionsService.updateSession(savedSessionId, {
          duration_minutes: Math.round(res.videoSession.video_duration_seconds / 60),
        });
      }

      setResult(res);
      setSelectedFrame(res.frameAnalyses[0] ?? null);
      setProcessingState({ status: 'completed', progress: 100, message: 'Analysis complete!' });
      setStep('results');
    } catch (error) {
      console.error('Processing failed:', error);
      setProcessingState({
        status: 'failed',
        progress: 0,
        message: error instanceof Error ? error.message : 'Processing failed',
      });
    }
  }, [selectedFile, savedSessionId]);

  // ── Derived values for results ────────────────────────────────────────────

  const avgPlayers = result
    ? Math.round(result.frameAnalyses.reduce((s, f) => s + f.playerCount, 0) / result.frameAnalyses.length)
    : 0;
  const allEvents = result ? [...new Set(result.frameAnalyses.flatMap(f => f.keyEvents))] : [];
  const ballVisiblePct = result
    ? Math.round((result.frameAnalyses.filter(f => f.ballVisible).length / result.frameAnalyses.length) * 100)
    : 0;
  const selectedTeam = teams.find(t => t.id === form.teamId);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">New Recording</h1>
          <p className="text-muted-foreground">
            {step === 'session' && 'Step 1 of 3 — Session details'}
            {step === 'upload' && 'Step 2 of 3 — Upload & analyze'}
            {step === 'results' && 'Step 3 of 3 — Results'}
          </p>
        </div>
        <Button variant="outline" onClick={() => navigate('/coach/sessions')}>
          Back to Sessions
        </Button>
      </div>

      {/* ── STEP 1: Session details ── */}
      {step === 'session' && (
        <Card>
          <CardHeader>
            <CardTitle>Session Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Session type */}
            <div className="space-y-2">
              <Label>Session Type</Label>
              <div className="flex gap-3">
                {(['game', 'practice'] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => setForm(prev => ({ ...prev, type: t }))}
                    className={`flex-1 py-2.5 rounded-lg border text-sm font-medium capitalize transition-colors ${
                      form.type === t
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border hover:border-primary/50'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Your team */}
            <div className="space-y-2">
              <Label htmlFor="team">Your Team</Label>
              {teamsLoading ? (
                <p className="text-sm text-muted-foreground">Loading teams...</p>
              ) : teams.length === 0 ? (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    You have no teams yet. <a href="/coach/teams" className="underline">Create a team first.</a>
                  </AlertDescription>
                </Alert>
              ) : (
                <select
                  id="team"
                  value={form.teamId}
                  onChange={e => setForm(prev => ({ ...prev, teamId: e.target.value }))}
                  className="w-full border border-border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  {teams.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              )}
            </div>

            {/* Opponent — only for games */}
            {form.type === 'game' && (
              <div className="space-y-2">
                <Label htmlFor="opponent">Opponent</Label>
                <Input
                  id="opponent"
                  placeholder="e.g. Riverside FC"
                  value={form.opponentName}
                  onChange={e => setForm(prev => ({ ...prev, opponentName: e.target.value }))}
                />
              </div>
            )}

            {/* Score — only for games */}
            {form.type === 'game' && (
              <div className="space-y-2">
                <Label>Final Score</Label>
                <div className="flex items-center gap-3">
                  <div className="flex-1 space-y-1">
                    <p className="text-xs text-muted-foreground">{selectedTeam?.name || 'Your team'}</p>
                    <Input
                      type="number"
                      min={0}
                      placeholder="0"
                      value={form.scoreHome}
                      onChange={e => setForm(prev => ({ ...prev, scoreHome: e.target.value }))}
                    />
                  </div>
                  <span className="text-xl font-bold text-muted-foreground mt-5">–</span>
                  <div className="flex-1 space-y-1">
                    <p className="text-xs text-muted-foreground">{form.opponentName || 'Opponent'}</p>
                    <Input
                      type="number"
                      min={0}
                      placeholder="0"
                      value={form.scoreAway}
                      onChange={e => setForm(prev => ({ ...prev, scoreAway: e.target.value }))}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Date */}
            <div className="space-y-2">
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                value={form.date}
                onChange={e => setForm(prev => ({ ...prev, date: e.target.value }))}
              />
            </div>

            {formError && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="whitespace-pre-wrap font-mono text-xs">{formError}</AlertDescription>
              </Alert>
            )}

            <Button
              className="w-full"
              onClick={handleSaveSession}
              disabled={teams.length === 0}
            >
              Continue to Upload
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── STEP 2: Upload ── */}
      {step === 'upload' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Upload Video Recording
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Session summary pill */}
            <div className="flex flex-wrap gap-2 text-sm">
              {selectedTeam && (
                <span className="px-3 py-1 rounded-full bg-primary/10 text-primary font-medium">{selectedTeam.name}</span>
              )}
              {form.type === 'game' && form.opponentName && (
                <span className="px-3 py-1 rounded-full bg-muted text-muted-foreground">vs {form.opponentName}</span>
              )}
              {form.type === 'game' && form.scoreHome !== '' && (
                <span className="px-3 py-1 rounded-full bg-muted text-muted-foreground font-mono">
                  {form.scoreHome} – {form.scoreAway}
                </span>
              )}
              <span className="px-3 py-1 rounded-full bg-muted text-muted-foreground capitalize">{form.type}</span>
              <span className="px-3 py-1 rounded-full bg-muted text-muted-foreground">{form.date}</span>
            </div>

            <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
              <FileVideo className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <p className="text-lg font-medium">Drop your video file here</p>
              <p className="text-sm text-muted-foreground mb-4">MP4, MOV, AVI supported</p>
              <input
                type="file"
                accept="video/*"
                onChange={handleFileSelect}
                className="hidden"
                id="video-upload"
              />
              <label htmlFor="video-upload">
                <Button variant="outline" asChild>
                  <span>Choose File</span>
                </Button>
              </label>
            </div>

            {selectedFile && (
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <FileVideo className="h-8 w-8 text-blue-500" />
                  <div>
                    <p className="font-medium">{selectedFile.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                    </p>
                  </div>
                </div>
                <Button
                  onClick={handleAnalyze}
                  disabled={processingState.status === 'processing'}
                >
                  {processingState.status === 'processing' ? (
                    <>
                      <Activity className="h-4 w-4 mr-2 animate-pulse" />
                      Analyzing...
                    </>
                  ) : (
                    'Upload & Analyze'
                  )}
                </Button>
              </div>
            )}

            {processingState.status !== 'idle' && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  {processingState.status === 'completed' ? (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  ) : processingState.status === 'failed' ? (
                    <AlertCircle className="h-5 w-5 text-red-500" />
                  ) : (
                    <Clock className="h-5 w-5 text-blue-500 animate-pulse" />
                  )}
                  <span className="text-sm font-medium">{processingState.message}</span>
                </div>
                <Progress value={processingState.progress} className="w-full" />
              </div>
            )}

            {processingState.status === 'failed' && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{processingState.message}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── STEP 3: Results ── */}
      {step === 'results' && result && (
        <div className="space-y-6">
          {/* Session header pills */}
          <div className="flex flex-wrap gap-2 text-sm">
            {selectedTeam && (
              <span className="px-3 py-1 rounded-full bg-primary/10 text-primary font-medium">{selectedTeam.name}</span>
            )}
            {form.type === 'game' && form.opponentName && (
              <span className="px-3 py-1 rounded-full bg-muted text-muted-foreground">vs {form.opponentName}</span>
            )}
            {form.type === 'game' && form.scoreHome !== '' && (
              <span className="px-3 py-1 rounded-full bg-green-100 text-green-800 font-mono font-semibold">
                {form.scoreHome} – {form.scoreAway}
              </span>
            )}
            <span className="px-3 py-1 rounded-full bg-green-100 text-green-700">
              <CheckCircle className="h-3 w-3 inline mr-1" />
              Session saved
            </span>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6 text-center">
                <FileVideo className="h-6 w-6 mx-auto text-purple-500 mb-2" />
                <div className="text-2xl font-bold">{Math.round(result.videoSession.video_duration_seconds)}s</div>
                <div className="text-sm text-muted-foreground">Duration</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6 text-center">
                <Users className="h-6 w-6 mx-auto text-blue-500 mb-2" />
                <div className="text-2xl font-bold">{avgPlayers}</div>
                <div className="text-sm text-muted-foreground">Avg Players/Frame</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6 text-center">
                <Eye className="h-6 w-6 mx-auto text-green-500 mb-2" />
                <div className="text-2xl font-bold">{ballVisiblePct}%</div>
                <div className="text-sm text-muted-foreground">Ball Tracked</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6 text-center">
                <Zap className="h-6 w-6 mx-auto text-orange-500 mb-2" />
                <div className="text-2xl font-bold">{allEvents.length}</div>
                <div className="text-sm text-muted-foreground">Event Types</div>
              </CardContent>
            </Card>
          </div>

          {/* Coaching Analysis */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Coaching Analysis
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed">{result.summary}</p>
              {allEvents.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {allEvents.map(event => (
                    <span key={event} className="text-xs px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 font-medium">
                      {event}
                    </span>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Gameplay Notes */}
          {result.gameplayNotes.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardList className="h-5 w-5" />
                  Gameplay Notes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {result.gameplayNotes.map((note, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm">
                      <span className="mt-0.5 flex-shrink-0 w-5 h-5 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                        {i + 1}
                      </span>
                      <span className="text-muted-foreground leading-relaxed">{note}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Tab bar */}
          <div className="flex gap-1 border-b border-border">
            {(['frames', 'players', 'ball'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setResultsTab(tab)}
                className={`px-4 py-2 text-sm font-medium capitalize transition-colors border-b-2 -mb-px ${
                  resultsTab === tab
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab === 'frames' ? 'Frame Analysis' : tab === 'players' ? 'Player Stats' : 'Ball Tracking'}
              </button>
            ))}
          </div>

          {/* ── Tab: Frame Analysis ── */}
          {resultsTab === 'frames' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="md:col-span-1">
                <CardHeader>
                  <CardTitle className="text-base">Frames ({result.frameAnalyses.length})</CardTitle>
                </CardHeader>
                <CardContent className="p-2 space-y-1">
                  {result.frameAnalyses.map((frame, i) => (
                    <button
                      key={i}
                      onClick={() => setSelectedFrame(frame)}
                      className={`w-full text-left rounded-lg p-2 transition-colors flex items-center gap-3 ${
                        selectedFrame?.timestamp === frame.timestamp
                          ? 'bg-primary text-primary-foreground'
                          : 'hover:bg-muted'
                      }`}
                    >
                      {frame.thumbnail && (
                        <img src={frame.thumbnail} alt={`${frame.timestamp.toFixed(1)}s`} className="w-16 h-10 object-cover rounded flex-shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-mono font-medium">{frame.timestamp.toFixed(1)}s</div>
                        <div className="text-xs opacity-75 truncate">{frame.scheme}</div>
                        {frame.ball.visible && (
                          <div className="text-xs opacity-60 truncate">⚽ {frame.ball.position}</div>
                        )}
                      </div>
                    </button>
                  ))}
                </CardContent>
              </Card>

              <Card className="md:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base">
                    {selectedFrame ? `Frame — ${selectedFrame.timestamp.toFixed(1)}s` : 'Select a frame'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {selectedFrame ? (
                    <>
                      {selectedFrame.thumbnail && (
                        <img src={selectedFrame.thumbnail} alt="Frame" className="w-full rounded-lg border" />
                      )}
                      <div className="grid grid-cols-3 gap-3 text-center">
                        <div className="bg-muted rounded-lg p-3">
                          <div className="text-xl font-bold">{selectedFrame.playerCount}</div>
                          <div className="text-xs text-muted-foreground">Players</div>
                        </div>
                        <div className="bg-muted rounded-lg p-3">
                          <div className="text-sm font-bold leading-snug">
                            {selectedFrame.ball.visible ? (selectedFrame.ball.position ?? 'visible') : 'Not tracked'}
                          </div>
                          <div className="text-xs text-muted-foreground">Ball position</div>
                        </div>
                        <div className="bg-muted rounded-lg p-3">
                          <div className="text-sm font-bold leading-tight">{selectedFrame.scheme}</div>
                          <div className="text-xs text-muted-foreground">Scheme</div>
                        </div>
                      </div>
                      {selectedFrame.ball.visible && selectedFrame.ball.possession && (
                        <div className="text-sm bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2">
                          ⚽ Ball possession: <span className="font-semibold">{selectedFrame.ball.possession}</span>
                        </div>
                      )}
                      <p className="text-sm text-muted-foreground">{selectedFrame.description}</p>
                      {selectedFrame.players.length > 0 && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="border-b border-border">
                                <th className="text-left py-1 pr-3 text-muted-foreground font-medium">#</th>
                                <th className="text-left py-1 pr-3 text-muted-foreground font-medium">Zone</th>
                                <th className="text-left py-1 text-muted-foreground font-medium">Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {selectedFrame.players.map((p, pi) => (
                                <tr key={pi} className="border-b border-border/40">
                                  <td className="py-1 pr-3 font-mono font-semibold">
                                    {p.jerseyNumber != null ? `#${p.jerseyNumber}` : '—'}
                                  </td>
                                  <td className="py-1 pr-3 text-muted-foreground">{p.zone}</td>
                                  <td className="py-1 text-muted-foreground">{p.action}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {selectedFrame.keyEvents.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {selectedFrame.keyEvents.map(event => (
                            <span key={event} className="text-xs px-2 py-1 rounded-full bg-orange-100 text-orange-700 font-medium">
                              {event}
                            </span>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">Select a frame to view details.</p>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* ── Tab: Player Stats ── */}
          {resultsTab === 'players' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Player Stats
                  <span className="text-sm font-normal text-muted-foreground ml-1">— aggregated across {result.frameAnalyses.length} frames</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {result.playerStats.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No players detected with identifiable jersey numbers.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left py-2 pr-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Player</th>
                          <th className="text-center py-2 pr-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Frames</th>
                          <th className="text-center py-2 pr-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Possessions</th>
                          <th className="text-left py-2 pr-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Top Zone</th>
                          <th className="text-left py-2 pr-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Top Action</th>
                          <th className="text-left py-2 font-medium text-muted-foreground text-xs uppercase tracking-wider">Court Zones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.playerStats.map((p: PlayerStat, i) => (
                          <tr key={i} className="border-b border-border/50 hover:bg-muted/30">
                            <td className="py-3 pr-4">
                              <span className={`font-mono font-bold text-base ${p.jerseyNumber != null ? 'text-primary' : 'text-muted-foreground'}`}>
                                {p.label}
                              </span>
                            </td>
                            <td className="py-3 pr-4 text-center">
                              <span className="font-semibold">{p.framesAppeared}</span>
                              <span className="text-muted-foreground text-xs ml-1">/ {result.frameAnalyses.length}</span>
                            </td>
                            <td className="py-3 pr-4 text-center">
                              <span className={`font-bold ${p.ballTouches > 0 ? 'text-green-600' : 'text-muted-foreground'}`}>
                                {p.ballTouches}
                              </span>
                            </td>
                            <td className="py-3 pr-4 text-muted-foreground text-xs">{p.topZone}</td>
                            <td className="py-3 pr-4">
                              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium capitalize">
                                {p.topAction}
                              </span>
                            </td>
                            <td className="py-3">
                              <div className="flex flex-wrap gap-1">
                                {p.zonesVisited.slice(0, 4).map(z => (
                                  <span key={z} className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{z}</span>
                                ))}
                                {p.zonesVisited.length > 4 && (
                                  <span className="text-xs text-muted-foreground">+{p.zonesVisited.length - 4}</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* ── Tab: Ball Tracking ── */}
          {resultsTab === 'ball' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="h-5 w-5" />
                  Ball Tracking Timeline
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Position heatmap grid */}
                {(() => {
                  const gridZones = [
                    'top-left', 'top-center', 'top-right',
                    'middle-left', 'middle-center', 'middle-right',
                    'bottom-left', 'bottom-center', 'bottom-right',
                  ];
                  const counts: Record<string, number> = {};
                  for (const f of result.frameAnalyses) {
                    if (f.ball.visible && f.ball.position) {
                      counts[f.ball.position] = (counts[f.ball.position] || 0) + 1;
                    }
                  }
                  const max = Math.max(1, ...Object.values(counts));
                  return (
                    <div>
                      <p className="text-xs text-muted-foreground mb-2">Basketball position heatmap — where the ball appeared most (darker = more frequent)</p>
                      <div className="grid grid-cols-3 gap-1 max-w-xs">
                        {gridZones.map(zone => {
                          const count = counts[zone] || 0;
                          const intensity = count / max;
                          return (
                            <div
                              key={zone}
                              className="aspect-video rounded flex items-center justify-center text-xs font-bold border border-border/50"
                              style={{ backgroundColor: `rgba(59,130,246,${0.05 + intensity * 0.7})`, color: intensity > 0.5 ? 'white' : 'inherit' }}
                            >
                              {count > 0 ? count : ''}
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                        <span>← Left baseline</span>
                        <span className="mx-auto">Mid-court</span>
                        <span>Right baseline →</span>
                      </div>
                    </div>
                  );
                })()}

                {/* Frame-by-frame ball log */}
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Ball movement log</p>
                  {result.frameAnalyses.map((f, i) => (
                    <div key={i} className="flex items-center gap-3 text-sm py-1.5 border-b border-border/40">
                      <span className="font-mono text-xs text-muted-foreground w-14 flex-shrink-0">{f.timestamp.toFixed(1)}s</span>
                      {f.ball.visible ? (
                        <>
                          <span className="text-green-600">⚽</span>
                          <span className="text-muted-foreground text-xs">{f.ball.position}</span>
                          {f.ball.possession && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-800 font-medium ml-auto flex-shrink-0">
                              {f.ball.possession}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-muted-foreground text-xs italic">Not tracked in this frame</span>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Button variant="outline" onClick={() => navigate('/coach/sessions')}>
            Back to Sessions
          </Button>
        </div>
      )}
    </div>
  );
};

export default VideoAnalysisPage;
