import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from '@/components/ui/sonner'

import LandingPage from '@/pages/LandingPage'
import CreateRoomPage from '@/pages/CreateRoomPage'
import JoinPage from '@/pages/JoinPage'
import VerifyPinPage from '@/pages/VerifyPinPage'
import RoomPage from '@/pages/RoomPage'
import PredictPage from '@/pages/PredictPage'
import GlobalLeaderboardPage from '@/pages/GlobalLeaderboardPage'
import BracketPage from '@/pages/BracketPage'
import AdminPage from '@/pages/AdminPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/create" element={<CreateRoomPage />} />
          <Route path="/join" element={<JoinPage />} />
          <Route path="/verify" element={<VerifyPinPage />} />
          <Route path="/room/:roomId" element={<RoomPage />} />
          <Route path="/room/:roomId/predict" element={<PredictPage />} />
          <Route path="/room/:roomId/bracket" element={<BracketPage />} />
          <Route path="/leaderboard" element={<GlobalLeaderboardPage />} />
          <Route path="/not-an-admin" element={<AdminPage />} />
        </Routes>
      </BrowserRouter>
      <Toaster richColors position="top-center" />
    </QueryClientProvider>
  )
}
