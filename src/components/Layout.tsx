import { useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Globe, LogOut, Music, VolumeX, Trophy } from 'lucide-react'
import FloatingFlags from '@/components/FloatingFlags'
import { useAuth } from '@/hooks/useAuth'
import { useAudio } from '@/hooks/useAudio'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'framer-motion'
import { authExpiredEvent } from '@/lib/api'

interface LayoutProps {
  children: React.ReactNode
}

export default function Layout({ children }: LayoutProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const { email, authed, logout } = useAuth()

  useEffect(() => {
    const handler = () => {
      logout()
      toast.error('Session expired — please sign in again', {
        action: { label: 'Sign In', onClick: () => navigate('/join') },
        duration: 8000,
      })
    }
    authExpiredEvent.addEventListener('expired', handler)
    return () => authExpiredEvent.removeEventListener('expired', handler)
  }, [logout, navigate])
  const { playing, toggle: toggleMusic } = useAudio()

  const handleLogout = () => {
    logout()
    toast.success('Logged out')
    navigate('/')
  }

  return (
    <div className="min-h-screen text-white relative">
      {!location.pathname.includes('/predict') && <FloatingFlags />}
      <nav
        className="bg-[#0a0f1e]/90 backdrop-blur-xl sticky top-0 z-50"
        style={{ borderBottom: '1px solid rgba(250,204,21,0.15)' }}
      >
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-bold text-lg tracking-tight group">
            <motion.span
              whileHover={{ rotate: [0, -15, 15, -8, 0], scale: [1, 1.2, 1] }}
              transition={{ duration: 0.5 }}
              style={{ display: 'inline-block' }}
              className="text-2xl"
            >⚽</motion.span>
            <span className="font-display text-2xl text-gold-gradient tracking-wider">KHELDIM</span>
            <span className="font-display text-sm text-white/30 tracking-wider">26</span>
          </Link>

          <div className="flex items-center gap-4 text-sm">
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.95 }}
              onClick={toggleMusic}
              className={`transition-colors ${playing ? 'text-yellow-400 hover:text-yellow-300' : 'text-white/30 hover:text-white/60'}`}
              title={playing ? 'Mute music' : 'Play music'}
            >
              {playing ? <Music className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </motion.button>

            <motion.div whileHover={{ y: -1 }}>
              <Link
                to="/leaderboard"
                className="flex items-center gap-1.5 text-white/50 hover:text-white transition-colors"
              >
                <Globe className="w-4 h-4" />
                <span className="hidden sm:inline text-xs font-semibold tracking-wide uppercase">Global</span>
              </Link>
            </motion.div>

            {authed ? (
              <>
                <motion.div whileHover={{ y: -1 }}>
                  <Link
                    to="/"
                    className="text-xs font-bold text-white/50 hover:text-yellow-400 transition-colors hidden sm:inline"
                  >
                    My Rooms
                  </Link>
                </motion.div>
                <span className="text-white/25 text-xs hidden sm:inline truncate max-w-30">{email}</span>
                <motion.button
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleLogout}
                  className="text-white/30 hover:text-white/70 transition-colors"
                  title="Log out"
                >
                  <LogOut className="w-4 h-4" />
                </motion.button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <motion.div whileTap={{ scale: 0.95 }}>
                  <Link
                    to="/join"
                    className="text-xs font-bold text-white/50 hover:text-white transition-colors px-3 py-1.5 rounded-full hover:bg-white/10"
                  >
                    Sign In
                  </Link>
                </motion.div>
                <motion.div whileTap={{ scale: 0.95 }}>
                  <Link
                    to="/create"
                    className="btn-gold flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold"
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    Create Room
                  </Link>
                </motion.div>
              </div>
            )}
          </div>
        </div>
      </nav>

      <main className="relative z-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  )
}
