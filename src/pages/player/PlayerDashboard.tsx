import { useState, useEffect } from "react";
import { TrendingUp, Star, MessageSquare, Target, Activity, Loader2 } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, Radar } from "recharts";
import { useAuth } from "@/hooks/useAuth";
import { aiContextService } from "@/services/aiContext";
import { groqService } from "@/services/groq";
import { useFeedback } from "@/hooks/useFeedback";
import { useSessions } from "@/hooks/useSessions";
import { playersService } from "@/services/players";

const performanceData: any[] = [];
const skillData: any[] = [];

const PlayerDashboard = () => {
  const { user } = useAuth();
  const [overallRating, setOverallRating] = useState<number | null>(null);
  const [ratingExplanation, setRatingExplanation] = useState<string>("");
  const [ratingLoading, setRatingLoading] = useState(false);
  const [sessionsCount, setSessionsCount] = useState(0);
  const [feedbackCount, setFeedbackCount] = useState(0);
  
  // Get player's team to fetch sessions
  const [teamId, setTeamId] = useState<string | null>(null);
  
  const { feedback } = useFeedback();
  const { sessions } = useSessions(teamId);

  useEffect(() => {
    const loadPlayerData = async () => {
      if (!user?.id) return;
      
      try {
        // Get player record to find team
        const player = await playersService.getPlayerByUserId(user.id);
        if (player.team_id) {
          setTeamId(player.team_id);
        }
      } catch (error) {
        console.log("Player not on a team yet");
      }
    };
    
    loadPlayerData();
  }, [user]);

  useEffect(() => {
    if (sessions) {
      setSessionsCount(sessions.length);
    }
  }, [sessions]);

  useEffect(() => {
    if (feedback) {
      setFeedbackCount(feedback.length);
    }
  }, [feedback]);

  useEffect(() => {
    const generateRating = async () => {
      if (!user?.id || ratingLoading) return;
      
      setRatingLoading(true);
      try {
        // Get player context
        const context = await aiContextService.getPlayerContext(user.id);
        
        // Generate rating using Groq
        const result = await groqService.generateOverallRating(context);
        setOverallRating(result.rating);
        setRatingExplanation(result.explanation);
      } catch (error) {
        console.error("Failed to generate rating:", error);
        setOverallRating(0);
        setRatingExplanation("Unable to generate rating. More data may be needed.");
      } finally {
        setRatingLoading(false);
      }
    };

    // Generate rating when user data is available
    if (user?.id) {
      generateRating();
    }
  }, [user?.id, feedback, sessions]);

  const recentFeedback = feedback?.slice(0, 5) || [];
  
  const stats = [
    { 
      label: "Overall Rating", 
      value: ratingLoading ? "..." : (overallRating !== null ? String(overallRating) : "0"), 
      icon: Star, 
      suffix: "/100",
      description: ratingExplanation 
    },
    { label: "Sessions Attended", value: String(sessionsCount), icon: Activity, suffix: "" },
    { label: "Coach Feedback", value: String(feedbackCount), icon: MessageSquare, suffix: "" },
    { label: "Improvement", value: "0%", icon: TrendingUp, suffix: "" },
  ];
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">My Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">Track your progress and coach feedback.</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(s => (
          <div key={s.label} className="glass-panel p-5 hover-lift relative">
            <s.icon className="h-4 w-4 text-muted-foreground mb-3" />
            <div className="stat-number">
              {s.label === "Overall Rating" && ratingLoading ? (
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              ) : (
                <>
                  {s.value}
                  <span className="text-sm text-muted-foreground font-normal">{s.suffix}</span>
                </>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
            {s.label === "Overall Rating" && s.description && (
              <p className="text-xs text-muted-foreground mt-2 italic">{s.description}</p>
            )}
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Performance Trend */}
        <div className="lg:col-span-2 glass-panel p-6">
          <h3 className="font-heading font-semibold mb-4">Performance Trend</h3>
          {performanceData.length === 0 ? (
            <div className="flex items-center justify-center h-[240px] text-muted-foreground">
              <p className="text-sm">No performance data yet</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={performanceData}>
                <defs>
                  <linearGradient id="playerGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(187, 82%, 53%)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="hsl(187, 82%, 53%)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="week" stroke="hsl(0, 0%, 40%)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(0, 0%, 40%)" fontSize={12} tickLine={false} axisLine={false} domain={[60, 100]} />
                <Tooltip contentStyle={{ background: "hsl(0, 0%, 10%)", border: "1px solid hsl(0, 0%, 18%)", borderRadius: "8px", fontSize: "12px" }} />
                <Area type="monotone" dataKey="score" stroke="hsl(187, 82%, 53%)" fill="url(#playerGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Skills Radar */}
        <div className="glass-panel p-6">
          <h3 className="font-heading font-semibold mb-4">Skill Breakdown</h3>
          {skillData.length === 0 ? (
            <div className="flex items-center justify-center h-[240px] text-muted-foreground">
              <p className="text-sm">No skill data yet</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <RadarChart data={skillData}>
                <PolarGrid stroke="hsl(0, 0%, 18%)" />
                <PolarAngleAxis dataKey="skill" stroke="hsl(0, 0%, 50%)" fontSize={10} />
                <Radar dataKey="value" stroke="hsl(217, 91%, 53%)" fill="hsl(217, 91%, 53%)" fillOpacity={0.2} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Recent Feedback */}
      <div className="glass-panel p-6">
        <h3 className="font-heading font-semibold mb-4">Recent Coach Feedback</h3>
        <div className="space-y-3">
          {recentFeedback.length === 0 ? (
            <p className="text-sm text-muted-foreground">No feedback yet. Your coach will provide feedback after sessions.</p>
          ) : (
            recentFeedback.map((fb) => (
              <div key={fb.id} className="flex gap-3 p-4 rounded-lg bg-secondary/50">
                <div className={`w-1 rounded-full shrink-0 ${
                  fb.type === "praise" || fb.type === "motivational" 
                    ? "bg-success" 
                    : fb.type === "corrective" 
                    ? "bg-warning" 
                    : "bg-primary"
                }`} />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs text-muted-foreground capitalize">{fb.type}</span>
                    {fb.created_at && (
                      <span className="text-xs text-muted-foreground">
                        {new Date(fb.created_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <p className="text-sm">{fb.content}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default PlayerDashboard;
