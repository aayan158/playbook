import { useState } from "react";

const CoachAnnouncements = () => {
  const [message, setMessage] = useState("");
  const announcements: any[] = [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">Announcements</h1>
        <p className="text-muted-foreground text-sm mt-1">Send messages to your teams.</p>
      </div>

      <div className="glass-panel p-6">
        <h3 className="font-heading font-semibold mb-4">New Announcement</h3>
        <textarea
          value={message}
          onChange={e => setMessage(e.target.value)}
          placeholder="Type your message..."
          className="w-full bg-secondary border border-border rounded-lg p-4 text-sm outline-none focus:border-primary transition-colors resize-none h-24"
        />
        <div className="flex items-center justify-between mt-3">
          <select className="bg-secondary border border-border rounded-lg px-3 py-2 text-sm outline-none">
            <option>All Teams</option>
            <option>Varsity Basketball</option>
            <option>JV Soccer</option>
          </select>
          <button className="gradient-primary text-primary-foreground px-5 py-2 rounded-lg text-sm font-medium uppercase tracking-wider">
            Send
          </button>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="font-heading font-semibold text-sm uppercase tracking-wider text-muted-foreground">Message History</h3>
        {announcements.length === 0 ? (
          <div className="glass-panel p-8 text-center">
            <p className="text-sm text-muted-foreground">No announcements yet. Create your first announcement above.</p>
          </div>
        ) : (
          announcements.map(a => (
            <div key={a.id} className="glass-panel p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono text-primary">{a.team}</span>
                <span className="text-xs text-muted-foreground">{a.date}</span>
              </div>
              <p className="text-sm">{a.text}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
export default CoachAnnouncements;
