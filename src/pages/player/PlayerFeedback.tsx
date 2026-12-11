import { useState } from 'react';
import { useFeedback } from '@/hooks/useFeedback';
import { FeedbackWithRelations } from '@/services/feedback';
import { loadStoredClips } from '@/pages/player/PlayerClips';
import { Loader2, Sparkles, RefreshCw } from 'lucide-react';

const TYPE_STYLES: Record<string, { label: string; bar: string; text: string }> = {
  praise:       { label: 'Praise',      bar: 'bg-green-500',  text: 'text-green-600' },
  motivational: { label: 'Motivation',  bar: 'bg-blue-500',   text: 'text-blue-600' },
  tactical:     { label: 'Tactical',    bar: 'bg-purple-500', text: 'text-purple-600' },
  corrective:   { label: 'Corrective',  bar: 'bg-amber-500',  text: 'text-amber-600' },
};

const MIN_FOR_ASSESSMENT = 3;

const PlayerFeedback = () => {
  const { feedback, isLoading } = useFeedback();
  const [assessment, setAssessment] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');

  const items = (feedback ?? []) as FeedbackWithRelations[];

  // Group by session date (or "General" if no session)
  const groups: Record<string, FeedbackWithRelations[]> = {};
  for (const f of items) {
    const key = f.session ? `${f.session.date} — ${f.session.type}` : 'General';
    if (!groups[key]) groups[key] = [];
    groups[key].push(f);
  }

  const handleGenerate = async () => {
    setGenerating(true);
    setGenError('');
    try {
      const { groqService } = await import('@/services/groq');
      const clips = loadStoredClips();
      const clipSummaries = clips.map(c => ({
        fileName: c.fileName,
        date: c.date,
        overallFormScore: c.overallFormScore,
        keyStrengths: c.keyStrengths,
        keyImprovements: c.keyImprovements,
      }));
      const result = await groqService.generatePlayerAssessment(
        items.map(f => ({
          type: f.type,
          content: f.content,
          date: new Date(f.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        })),
        clipSummaries.length > 0 ? clipSummaries : undefined
      );
      setAssessment(result);
    } catch (err: any) {
      setGenError(err.message || 'Failed to generate assessment.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">My Feedback</h1>
        <p className="text-muted-foreground text-sm mt-1">Coach feedback from your coach.</p>
      </div>

      {isLoading ? (
        <div className="glass-panel p-12 flex items-center justify-center gap-3 text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading feedback...
        </div>
      ) : items.length === 0 ? (
        <div className="glass-panel p-12 text-center">
          <p className="text-muted-foreground">No feedback yet. Feedback will appear here once your coach provides it.</p>
        </div>
      ) : (
        <>
          {/* AI Overall Assessment — unlocks at 3+ feedback items */}
          {items.length >= MIN_FOR_ASSESSMENT ? (
            <div className="glass-panel p-6 border border-primary/20">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <h2 className="font-heading font-semibold">AI Overall Assessment</h2>
                </div>
                <button
                  onClick={handleGenerate}
                  disabled={generating}
                  className="flex items-center gap-1.5 text-xs font-medium gradient-primary text-primary-foreground px-4 py-2 rounded-lg disabled:opacity-50"
                >
                  {generating ? (
                    <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Generating...</>
                  ) : assessment ? (
                    <><RefreshCw className="h-3.5 w-3.5" /> Regenerate</>
                  ) : (
                    <><Sparkles className="h-3.5 w-3.5" /> Generate Assessment</>
                  )}
                </button>
              </div>

              {assessment ? (
                <p className="text-sm leading-relaxed whitespace-pre-line">{assessment}</p>
              ) : genError ? (
                <p className="text-sm text-red-500">{genError}</p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  You have {items.length} feedback items{loadStoredClips().length > 0 ? ` and ${loadStoredClips().length} clip ${loadStoredClips().length === 1 ? 'analysis' : 'analyses'}` : ''}. Click Generate for an AI-powered overall assessment combining coach feedback{loadStoredClips().length > 0 ? ' and your form analysis' : ''}.
                </p>
              )}
            </div>
          ) : (
            <div className="glass-panel p-4 border border-dashed border-border flex items-center gap-3 text-sm text-muted-foreground">
              <Sparkles className="h-4 w-4 flex-shrink-0" />
              <span>
                AI assessment unlocks after {MIN_FOR_ASSESSMENT} feedback items. ({items.length}/{MIN_FOR_ASSESSMENT} so far)
              </span>
            </div>
          )}

          {/* Feedback groups */}
          {Object.entries(groups).map(([group, groupItems]) => (
            <div key={group} className="glass-panel p-6">
              <h3 className="font-heading font-semibold mb-4 capitalize">{group}</h3>
              <div className="space-y-3">
                {groupItems.map(item => {
                  const style = TYPE_STYLES[item.type] ?? TYPE_STYLES.tactical;
                  return (
                    <div key={item.id} className="flex gap-3 p-3 rounded-lg bg-secondary/50">
                      <div className={`w-1 rounded-full shrink-0 ${style.bar}`} />
                      <div className="flex-1 min-w-0">
                        <span className={`text-xs font-medium uppercase tracking-wider ${style.text}`}>
                          {style.label}
                        </span>
                        <p className="text-sm mt-1 leading-relaxed">{item.content}</p>
                        <p className="text-xs text-muted-foreground mt-1.5">
                          {new Date(item.created_at).toLocaleDateString('en-US', {
                            month: 'short', day: 'numeric', year: 'numeric',
                          })}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
};

export default PlayerFeedback;
