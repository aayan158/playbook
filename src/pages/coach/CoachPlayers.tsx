import { TrendingUp, TrendingDown } from "lucide-react";

const CoachPlayers = () => {
  const players: any[] = [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">Players</h1>
        <p className="text-muted-foreground text-sm mt-1">View and manage your roster.</p>
      </div>
      {players.length === 0 ? (
        <div className="glass-panel p-12 text-center">
          <p className="text-muted-foreground">No players yet. Add players to get started.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {players.map(p => (
            <div key={p.name} className="glass-panel p-5 hover-lift cursor-pointer group">
              <div className="flex items-start justify-between mb-3">
                <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center font-mono font-bold text-lg text-muted-foreground">
                  {p.number}
                </div>
                <div className="flex items-center gap-1">
                  {p.trend === "up" ? (
                    <TrendingUp className="h-4 w-4 text-success" />
                  ) : (
                    <TrendingDown className="h-4 w-4 text-destructive" />
                  )}
                  <span className="stat-number text-lg">{p.score}</span>
                </div>
              </div>
              <h3 className="font-heading font-semibold group-hover:text-primary transition-colors">{p.name}</h3>
              <p className="text-xs text-muted-foreground">{p.position}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
export default CoachPlayers;
