import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { SupabaseStatus } from "./components/SupabaseStatus";
import LandingPage from "./pages/LandingPage";
import AuthPage from "./pages/AuthPage";
import CoachLayout from "./components/CoachLayout";
import PlayerLayout from "./components/PlayerLayout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import CoachDashboard from "./pages/coach/CoachDashboard";
import CoachTeams from "./pages/coach/CoachTeams";
import CoachSessions from "./pages/coach/CoachSessions";
import CoachStats from "./pages/coach/CoachStats";
import CoachAI from "./pages/coach/CoachAI";
import CoachAnnouncements from "./pages/coach/CoachAnnouncements";
import CoachRecordings from "./pages/coach/CoachRecordings";
import CoachSettings from "./pages/coach/CoachSettings";
import PlayerDashboard from "./pages/player/PlayerDashboard";
import PlayerFeedback from "./pages/player/PlayerFeedback";
import PlayerStats from "./pages/player/PlayerStats";
import PlayerClips from "./pages/player/PlayerClips";
import PlayerAI from "./pages/player/PlayerAI";
import PlayerTeam from "./pages/player/PlayerTeam";
import PlayerSettings from "./pages/player/PlayerSettings";
import NotFound from "./pages/NotFound";
import VideoAnalysisPage from "./pages/VideoAnalysisPage";

const queryClient = new QueryClient();

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />

          {/* Coach Routes */}
          <Route path="/coach" element={<ProtectedRoute requiredRole="coach"><CoachLayout><CoachDashboard /></CoachLayout></ProtectedRoute>} />
          <Route path="/coach/teams" element={<ProtectedRoute requiredRole="coach"><CoachLayout><CoachTeams /></CoachLayout></ProtectedRoute>} />
          <Route path="/coach/sessions" element={<ProtectedRoute requiredRole="coach"><CoachLayout><CoachSessions /></CoachLayout></ProtectedRoute>} />
          <Route path="/coach/stats" element={<ProtectedRoute requiredRole="coach"><CoachLayout><CoachStats /></CoachLayout></ProtectedRoute>} />
          <Route path="/coach/ai" element={<ProtectedRoute requiredRole="coach"><CoachLayout><CoachAI /></CoachLayout></ProtectedRoute>} />
          <Route path="/coach/announcements" element={<ProtectedRoute requiredRole="coach"><CoachLayout><CoachAnnouncements /></CoachLayout></ProtectedRoute>} />
          <Route path="/coach/recordings" element={<ProtectedRoute requiredRole="coach"><CoachLayout><CoachRecordings /></CoachLayout></ProtectedRoute>} />
          <Route path="/coach/settings" element={<ProtectedRoute requiredRole="coach"><CoachLayout><CoachSettings /></CoachLayout></ProtectedRoute>} />

          {/* Player Routes */}
          <Route path="/player" element={<ProtectedRoute requiredRole="player"><PlayerLayout><PlayerDashboard /></PlayerLayout></ProtectedRoute>} />
          <Route path="/player/feedback" element={<ProtectedRoute requiredRole="player"><PlayerLayout><PlayerFeedback /></PlayerLayout></ProtectedRoute>} />
          <Route path="/player/stats" element={<ProtectedRoute requiredRole="player"><PlayerLayout><PlayerStats /></PlayerLayout></ProtectedRoute>} />
          <Route path="/player/clips" element={<ProtectedRoute requiredRole="player"><PlayerLayout><PlayerClips /></PlayerLayout></ProtectedRoute>} />
          <Route path="/player/ai" element={<ProtectedRoute requiredRole="player"><PlayerLayout><PlayerAI /></PlayerLayout></ProtectedRoute>} />
          <Route path="/player/team" element={<ProtectedRoute requiredRole="player"><PlayerLayout><PlayerTeam /></PlayerLayout></ProtectedRoute>} />
          <Route path="/player/settings" element={<ProtectedRoute requiredRole="player"><PlayerLayout><PlayerSettings /></PlayerLayout></ProtectedRoute>} />

          <Route path="/coach/video-analysis" element={<ProtectedRoute requiredRole="coach"><CoachLayout><VideoAnalysisPage /></CoachLayout></ProtectedRoute>} />

          <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
        <SupabaseStatus />
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
