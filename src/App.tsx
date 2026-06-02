import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom'
import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from '@/components/ui/sonner'
import { isAuthenticated } from '@/lib/auth'

import LandingPage from '@/pages/LandingPage'
import CreateRoomPage from '@/pages/CreateRoomPage'
import JoinPage from '@/pages/JoinPage'
import VerifyPinPage from '@/pages/VerifyPinPage'
import RoomPage from '@/pages/RoomPage'
import PredictPage from '@/pages/PredictPage'
import GlobalLeaderboardPage from '@/pages/GlobalLeaderboardPage'
import BracketPage from '@/pages/BracketPage'
import AdminPage from '@/pages/AdminPage'

/** Redirects to /join?roomId=X before the protected page mounts (no hooks violation) */
function RequireAuth({ children }: { children: React.ReactNode }) {
  const { roomId } = useParams()
  if (!isAuthenticated()) {
    return <Navigate to={`/join${roomId ? `?roomId=${roomId}` : ''}`} replace />
  }
  return <>{children}</>
}

export default function App() {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: { retry: 1, staleTime: 30_000 },
    },
  }))

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/create" element={<CreateRoomPage />} />
          <Route path="/join" element={<JoinPage />} />
          <Route path="/verify" element={<VerifyPinPage />} />
          <Route path="/room/:roomId" element={<RoomPage />} />
          <Route path="/room/:roomId/predict" element={<RequireAuth><PredictPage /></RequireAuth>} />
          <Route path="/room/:roomId/bracket" element={<RequireAuth><BracketPage /></RequireAuth>} />
          <Route path="/leaderboard" element={<GlobalLeaderboardPage />} />
          <Route path="/not-an-admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster richColors position="top-center" />
    </QueryClientProvider>
  )
}
