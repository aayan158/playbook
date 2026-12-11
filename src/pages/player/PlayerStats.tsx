import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";

const trendData: any[] = [];
const skillMetrics: any[] = [];

const PlayerStats = () => (
  <div className="space-y-6">
    <div>
      <h1 className="text-2xl font-heading font-bold">My Stats</h1>
      <p className="text-muted-foreground text-sm mt-1">Your performance metrics and trends.</p>
    </div>

    <div className="grid lg:grid-cols-2 gap-6">
      <div className="glass-panel p-6">
        <h3 className="font-heading font-semibold mb-4">Performance Over Time</h3>
        {trendData.length === 0 ? (
          <div className="flex items-center justify-center h-[280px] text-muted-foreground">
            <p className="text-sm">No performance data yet</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={trendData}>
              <defs>
                <linearGradient id="statGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(187,82%,53%)" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="hsl(187,82%,53%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="week" stroke="hsl(0,0%,40%)" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="hsl(0,0%,40%)" fontSize={12} tickLine={false} axisLine={false} domain={[60, 100]} />
              <Tooltip contentStyle={{ background: "hsl(0,0%,10%)", border: "1px solid hsl(0,0%,18%)", borderRadius: "8px", fontSize: "12px" }} />
              <Area type="monotone" dataKey="score" stroke="hsl(187,82%,53%)" fill="url(#statGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="glass-panel p-6">
        <h3 className="font-heading font-semibold mb-4">Skill Breakdown</h3>
        {skillMetrics.length === 0 ? (
          <div className="flex items-center justify-center h-[280px] text-muted-foreground">
            <p className="text-sm">No skill data yet</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={skillMetrics}>
              <XAxis dataKey="skill" stroke="hsl(0,0%,40%)" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="hsl(0,0%,40%)" fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
              <Tooltip contentStyle={{ background: "hsl(0,0%,10%)", border: "1px solid hsl(0,0%,18%)", borderRadius: "8px", fontSize: "12px" }} />
              <Bar dataKey="value" fill="hsl(217,91%,53%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>

    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {[
        { label: "Games Played", value: "0" },
        { label: "Avg. Rating", value: "0" },
        { label: "Coach Mentions", value: "0" },
        { label: "Improvement", value: "0%" },
      ].map(s => (
        <div key={s.label} className="glass-panel p-5 text-center">
          <div className="stat-number">{s.value}</div>
          <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
        </div>
      ))}
    </div>
  </div>
);
export default PlayerStats;
