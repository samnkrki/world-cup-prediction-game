import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from '@/components/ui/sonner'
import { isAuthenticated } from '@/lib/auth'

import LandingPage from '@/pages/LandingPage'
import LoginPage from '@/pages/LoginPage'
import VerifyPinPage from '@/pages/VerifyPinPage'
import PredictPage from '@/pages/PredictPage'
import GlobalLeaderboardPage from '@/pages/GlobalLeaderboardPage'
import BracketPage from '@/pages/BracketPage'
import AdminPage from '@/pages/AdminPage'

function RequireAuth({ children }: { children: React.ReactNode }) {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />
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
          <Route path="/login" element={<LoginPage />} />
          <Route path="/verify" element={<VerifyPinPage />} />
          <Route path="/predict" element={<RequireAuth><PredictPage /></RequireAuth>} />
          <Route path="/bracket" element={<RequireAuth><BracketPage /></RequireAuth>} />
          <Route path="/leaderboard" element={<GlobalLeaderboardPage />} />
          <Route path="/not-an-admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster richColors position="top-center" />
    </QueryClientProvider>
  )
}
