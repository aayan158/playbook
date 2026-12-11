import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export const SupabaseStatus = () => {
  const [status, setStatus] = useState<{
    configured: boolean;
    connected: boolean;
    error: string | null;
  }>({
    configured: false,
    connected: false,
    error: null,
  });

  useEffect(() => {
    const checkStatus = async () => {
      const url = import.meta.env.VITE_SUPABASE_URL;
      const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

      if (!url || !key || url === 'your_supabase_project_url' || key === 'your_supabase_anon_key') {
        setStatus({
          configured: false,
          connected: false,
          error: 'Environment variables not configured',
        });
        return;
      }

      setStatus({ configured: true, connected: false, error: null });

      try {
        // Try a simple query to check connection
        const { error } = await supabase.from('users').select('count').limit(1);
        
        if (error) {
          // If it's a "relation does not exist" error, schema hasn't been set up
          if (error.code === '42P01' || error.message?.includes('does not exist')) {
            setStatus({
              configured: true,
              connected: false,
              error: 'Database schema not set up. Please run the SQL from supabase/schema.sql',
            });
          } else {
            setStatus({
              configured: true,
              connected: false,
              error: error.message,
            });
          }
        } else {
          setStatus({
            configured: true,
            connected: true,
            error: null,
          });
        }
      } catch (err: any) {
        setStatus({
          configured: true,
          connected: false,
          error: err.message || 'Connection failed',
        });
      }
    };

    checkStatus();
  }, []);

  // Only show in development
  if (import.meta.env.PROD) {
    return null;
  }

  if (!status.configured) {
    return (
      <div className="fixed bottom-4 right-4 max-w-sm glass-panel p-4 rounded-lg border border-warning/50 bg-warning/10">
        <p className="text-sm font-semibold text-warning mb-2">⚠️ Supabase Not Configured</p>
        <p className="text-xs text-muted-foreground mb-2">
          Create a <code className="bg-secondary px-1 py-0.5 rounded">.env</code> file with:
        </p>
        <pre className="text-xs bg-secondary p-2 rounded overflow-auto mb-2">
          {`VITE_SUPABASE_URL=your_url
VITE_SUPABASE_ANON_KEY=your_key`}
        </pre>
      </div>
    );
  }

  if (!status.connected) {
    return (
      <div className="fixed bottom-4 right-4 max-w-sm glass-panel p-4 rounded-lg border border-destructive/50 bg-destructive/10">
        <p className="text-sm font-semibold text-destructive mb-2">❌ Supabase Connection Issue</p>
        <p className="text-xs text-muted-foreground">{status.error}</p>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 max-w-sm glass-panel p-4 rounded-lg border border-success/50 bg-success/10">
      <p className="text-sm font-semibold text-success">✅ Supabase Connected</p>
    </div>
  );
};
