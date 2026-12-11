import { TrendingUp, Users, CalendarDays, Brain, Activity, Target, Zap } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";

const performanceData: any[] = [];
const playerAttention: any[] = [];
const recentSessions: any[] = [];
const aiInsights: any[] = [];
const stats = [
  { label: "Total Players", value: "0", icon: Users, change: "" },
  { label: "Sessions This Week", value: "0", icon: CalendarDays, change: "" },
  { label: "AI Insights", value: "0", icon: Brain, change: "" },
  { label: "Avg. Performance", value: "0%", icon: TrendingUp, change: "" },
];

const CoachDashboard = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">Welcome back, Coach. Here's your team overview.</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(s => (
          <div key={s.label} className="glass-panel p-5 hover-lift">
            <div className="flex items-center justify-between mb-3">
              <s.icon className="h-4 w-4 text-muted-foreground" />
              {s.change && <span className="text-xs font-mono text-success">{s.change}</span>}
            </div>
            <div className="stat-number">{s.value}</div>
            <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Performance Chart */}
        <div className="lg:col-span-2 glass-panel p-6">
          <h3 className="font-heading font-semibold mb-4">Team Performance Trend</h3>
          {performanceData.length === 0 ? (
            <div className="flex items-center justify-center h-[240px] text-muted-foreground">
              <p className="text-sm">No performance data yet</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={performanceData}>
                <defs>
                  <linearGradient id="perfGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(217, 91%, 53%)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="hsl(217, 91%, 53%)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="week" stroke="hsl(0, 0%, 40%)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(0, 0%, 40%)" fontSize={12} tickLine={false} axisLine={false} domain={[60, 100]} />
                <Tooltip contentStyle={{ background: "hsl(0, 0%, 10%)", border: "1px solid hsl(0, 0%, 18%)", borderRadius: "8px", fontSize: "12px" }} />
                <Area type="monotone" dataKey="score" stroke="hsl(217, 91%, 53%)" fill="url(#perfGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* AI Insights */}
        <div className="glass-panel p-6">
          <div className="flex items-center gap-2 mb-4">
            <Brain className="h-4 w-4 text-primary" />
            <h3 className="font-heading font-semibold">AI Insights</h3>
          </div>
          <div className="space-y-3">
            {aiInsights.length === 0 ? (
              <p className="text-sm text-muted-foreground">No AI insights yet</p>
            ) : (
              aiInsights.map((insight, i) => (
                <div key={i} className={`p-3 rounded-lg text-xs leading-relaxed ${
                  insight.type === "warning" ? "bg-warning/10 text-warning" :
                  insight.type === "success" ? "bg-success/10 text-success" :
                  "bg-primary/10 text-primary"
                }`}>
                  {insight.text}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Player Attention Heatmap */}
        <div className="glass-panel p-6">
          <h3 className="font-heading font-semibold mb-4">Player Mention Frequency</h3>
          {playerAttention.length === 0 ? (
            <div className="flex items-center justify-center h-[200px] text-muted-foreground">
              <p className="text-sm">No player mention data yet</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={playerAttention} layout="vertical">
                <XAxis type="number" stroke="hsl(0, 0%, 40%)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" stroke="hsl(0, 0%, 40%)" fontSize={12} tickLine={false} axisLine={false} width={60} />
                <Tooltip contentStyle={{ background: "hsl(0, 0%, 10%)", border: "1px solid hsl(0, 0%, 18%)", borderRadius: "8px", fontSize: "12px" }} />
                <Bar dataKey="mentions" fill="hsl(187, 82%, 53%)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Recent Sessions */}
        <div className="glass-panel p-6">
          <h3 className="font-heading font-semibold mb-4">Recent Sessions</h3>
          <div className="space-y-3">
            {recentSessions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No sessions yet</p>
            ) : (
              recentSessions.map(session => (
                <div key={session.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors">
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${session.type === "Game" ? "bg-accent" : "bg-primary"}`} />
                    <div>
                      <p className="text-sm font-medium">{session.type}</p>
                      <p className="text-xs text-muted-foreground">{session.date} · {session.duration}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-mono text-muted-foreground">{session.players} players</p>
                    <p className="text-xs font-mono text-primary">{session.insights} insights</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CoachDashboard;
