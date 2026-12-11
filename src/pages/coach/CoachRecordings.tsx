import { useState } from 'react';
import { useRecordings } from '@/hooks/useRecordings';
import { useTeams } from '@/hooks/useTeams';
import { useAuth } from '@/hooks/useAuth';
import { Recording } from '@/types/database';
import { Play, Pause, Clock, Calendar, Users, Trash2, Download, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

const CoachRecordings = () => {
  const { user } = useAuth();
  const { recordings, isLoading, deleteRecording } = useRecordings();
  const { teams } = useTeams();
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioElements, setAudioElements] = useState<Record<string, HTMLAudioElement>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const getTeamName = (teamId: string) => {
    return teams?.find(t => t.id === teamId)?.name || 'Unknown Team';
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handlePlay = (recording: Recording) => {
    // Stop any currently playing audio
    Object.values(audioElements).forEach(audio => {
      audio.pause();
      audio.currentTime = 0;
    });

    if (playingId === recording.id) {
      // Pause if already playing
      setPlayingId(null);
      return;
    }

    // Create new audio element if needed
    if (!audioElements[recording.id]) {
      const audio = new Audio(recording.audio_url);
      audio.addEventListener('ended', () => setPlayingId(null));
      setAudioElements(prev => ({ ...prev, [recording.id]: audio }));
      audio.play();
    } else {
      audioElements[recording.id].play();
    }

    setPlayingId(recording.id);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteRecording.mutateAsync(id);
      setConfirmDeleteId(null);
      // Clean up audio element
      if (audioElements[id]) {
        audioElements[id].pause();
        delete audioElements[id];
        setAudioElements({ ...audioElements });
      }
    } catch (err) {
      console.error('Failed to delete recording:', err);
    }
  };

  const groupedRecordings = recordings?.reduce((acc, recording) => {
    const date = new Date(recording.timestamp).toLocaleDateString();
    if (!acc[date]) {
      acc[date] = [];
    }
    acc[date].push(recording);
    return acc;
  }, {} as Record<string, Recording[]>) || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">Audio Recordings</h1>
        <p className="text-muted-foreground text-sm mt-1">
          View and manage audio recordings from your device - timeout recordings and key moments.
        </p>
      </div>

      {isLoading ? (
        <div className="glass-panel p-12 text-center">
          <p className="text-muted-foreground">Loading recordings...</p>
        </div>
      ) : recordings && recordings.length === 0 ? (
        <div className="glass-panel p-12 text-center">
          <Volume2 className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
          <p className="text-muted-foreground mb-2">No audio recordings yet.</p>
          <p className="text-sm text-muted-foreground">
            Audio recordings from your device will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedRecordings).map(([date, dateRecordings]) => (
            <div key={date} className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span className="font-medium">{date}</span>
              </div>
              <div className="space-y-2">
                {dateRecordings.map((recording) => (
                  <div
                    key={recording.id}
                    className="glass-panel p-4 hover-lift transition-all"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="flex items-center gap-1.5">
                            <Volume2 className="h-3.5 w-3.5 text-muted-foreground" />
                            <div className={`px-2 py-1 rounded text-xs font-medium ${
                              recording.type === 'timeout'
                                ? 'bg-primary/10 text-primary'
                                : 'bg-accent/10 text-accent'
                            }`}>
                              {recording.type === 'timeout' ? 'Timeout' : 'Key Moment'}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Users className="h-3 w-3" />
                            <span>{getTeamName(recording.team_id)}</span>
                          </div>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            <span>{formatDuration(recording.duration_seconds)}</span>
                          </div>
                        </div>
                        {recording.metadata?.summary && (
                          <div className="mb-2 p-2 rounded bg-primary/5 border border-primary/20">
                            <p className="text-xs font-semibold text-primary mb-1">Summary</p>
                            <p className="text-sm text-muted-foreground">{recording.metadata.summary}</p>
                          </div>
                        )}
                        {recording.transcript && (
                          <div className="mb-2">
                            <p className="text-xs font-semibold text-muted-foreground mb-1">Full Transcript</p>
                            <p className="text-sm text-muted-foreground line-clamp-3">
                              {recording.transcript}
                            </p>
                          </div>
                        )}
                        {recording.metadata?.keypoints && Array.isArray(recording.metadata.keypoints) && recording.metadata.keypoints.length > 0 && (
                          <div className="mt-2 space-y-1">
                            <p className="text-xs font-semibold text-muted-foreground mb-1">Key Points</p>
                            {recording.metadata.keypoints.slice(0, 3).map((kp: any, idx: number) => (
                              <div key={idx} className="flex items-start gap-2 text-xs text-muted-foreground">
                                <span className="font-mono font-semibold text-primary">{kp.timestamp}s</span>
                                <span>{kp.text}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground mt-2">
                          {new Date(recording.timestamp).toLocaleTimeString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant={playingId === recording.id ? "default" : "ghost"}
                          size="sm"
                          onClick={() => handlePlay(recording)}
                          className={`h-9 w-9 p-0 ${playingId === recording.id ? 'gradient-primary text-primary-foreground' : ''}`}
                          title={playingId === recording.id ? 'Pause audio' : 'Play audio'}
                        >
                          {playingId === recording.id ? (
                            <Pause className="h-4 w-4" />
                          ) : (
                            <Play className="h-4 w-4" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => window.open(recording.audio_url, '_blank')}
                          className="h-9 w-9 p-0"
                          title="Download"
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        {confirmDeleteId === recording.id ? (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">Delete?</span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(recording.id)}
                              disabled={deleteRecording.isPending}
                              className="h-9 px-2 text-xs text-destructive hover:text-destructive"
                            >
                              Yes
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-9 px-2 text-xs"
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmDeleteId(recording.id)}
                            className="h-9 w-9 p-0 text-muted-foreground hover:text-destructive"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CoachRecordings;
