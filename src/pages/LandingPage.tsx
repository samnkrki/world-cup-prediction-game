import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Search, Users, Trophy, Zap, Clock } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import Layout from '@/components/Layout'
import { searchRooms, getMatches, getMyRooms, leaveRoom } from '@/lib/api'
import { toast } from 'sonner'
import { TeamFlag } from '@/components/ui/TeamFlag'
import { ConfirmInline } from '@/components/ui/ConfirmInline'
import type { WcRoom, WcMatch } from '@/types'
import { useDebounce } from '@/hooks/useDebounce'
import { isAuthenticated, getEmail } from '@/lib/auth'


export default function LandingPage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const debouncedQuery = useDebounce(query, 400)
  const authed = isAuthenticated()

  const { data, isLoading } = useQuery({
    queryKey: ['rooms', 'search', debouncedQuery],
    queryFn: () => searchRooms(debouncedQuery),
    staleTime: 30_000,
  })

  const { data: matchData } = useQuery({
    queryKey: ['matches'],
    queryFn: () => getMatches(),
    staleTime: 60_000,
  })

  const { data: myRoomsData } = useQuery({
    queryKey: ['rooms', 'mine'],
    queryFn: () => getMyRooms(),
    enabled: authed,
    staleTime: 30_000,
  })

  const now = new Date()
  const today = now.toDateString()

  const todaysMatches = (matchData?.matches ?? []).filter(
    m => new Date(m.kickoffTime).toDateString() === today
  )
  const upNextMatches = (matchData?.matches ?? [])
    .filter(m => m.status === 'SCHEDULED' && new Date(m.kickoffTime) > now)
    .sort((a, b) => new Date(a.kickoffTime).getTime() - new Date(b.kickoffTime).getTime())
    .slice(0, 4)

  const featuredMatches = todaysMatches.length > 0 ? todaysMatches : upNextMatches
  const sectionLabel = todaysMatches.length > 0 ? "Today's Matches" : "Up Next"

  return (
    <Layout>
      {/* Hero */}
      <section className="relative z-10 px-4 pt-12 pb-10 text-center">
        {/* Pitch lines bg */}
        <div className="pointer-events-none absolute inset-0 pitch-lines opacity-60" />
        {/* Yellow radial glow behind text */}
        <div className="pointer-events-none absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 w-150 h-75 bg-yellow-400/10 blur-[80px] rounded-full" />

        <div className="animate-in fade-in-0 slide-in-from-bottom-6 duration-500 relative">
          <a
            href="https://world-cup-prediction-game.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-yellow-400/10 hover:bg-yellow-400/20 border border-yellow-400/30 text-yellow-400 text-xs font-semibold px-4 py-1.5 rounded-full mb-5 transition-colors"
          >
            <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
            Live at world-cup-prediction-game.vercel.app
            <span className="text-yellow-400/50">↗</span>
          </a>
          <div className="text-5xl mb-4 drop-shadow-[0_0_30px_rgba(250,204,21,0.5)]">🏆</div>
          <h1 className="font-display text-[64px] sm:text-[88px] leading-none mb-3">
            <span className="text-white block">WORLD CUP</span>
            <span className="text-gold-gradient block" style={{ filter: 'drop-shadow(0 0 40px rgba(250,204,21,0.4))' }}>2026</span>
          </h1>
          <p className="text-white/50 text-xs mb-6 max-w-xs mx-auto tracking-wide uppercase font-semibold">
            Predict · Compete · Dominate
          </p>

          <div className="flex gap-3 justify-center flex-wrap mb-6">
            <motion.div whileTap={{ scale: 0.97 }}>
              <Button
                size="lg"
                className="btn-gold font-bold rounded-full px-8 shadow-[0_4px_24px_rgba(250,204,21,0.3)]"
                onClick={() => navigate('/create')}
              >
                <Trophy className="w-4 h-4 mr-2" />
                Create a Room
              </Button>
            </motion.div>
            <motion.div whileTap={{ scale: 0.97 }}>
              <Button
                size="lg"
                variant="outline"
                className="rounded-full px-8 border-white/30 text-white! hover:bg-white/10 hover:text-white! hover:border-white/50 transition-colors backdrop-blur-sm bg-transparent"
                onClick={() => navigate('/join')}
              >
                <Zap className="w-4 h-4 mr-2" />
                Join a Room
              </Button>
            </motion.div>
          </div>

          {/* Search — inline in hero, dropdown results */}
          <div className="relative max-w-md mx-auto">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 z-10" />
              <Input
                value={query}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
                placeholder="Search public rooms…"
                className="pl-11 pr-4 h-12 bg-white/10 border-white/20 text-white placeholder:text-white/40 rounded-full backdrop-blur-sm focus:border-yellow-400/50 focus:bg-white/15 transition-all"
              />
              {isLoading && (
                <div className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-yellow-400/40 border-t-yellow-400 rounded-full animate-spin" />
              )}
            </div>

            {/* Dropdown results — opens on focus even with no query */}
            {searchFocused && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-[#0d1525]/95 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden shadow-[0_8px_40px_rgba(0,0,0,0.6)] z-50">
                {isLoading ? (
                  <div className="flex justify-center py-6">
                    <div className="w-5 h-5 border-2 border-yellow-400/40 border-t-yellow-400 rounded-full animate-spin" />
                  </div>
                ) : data?.rooms && data.rooms.length > 0 ? (
                  <div className="p-2 space-y-1 max-h-72 overflow-y-auto">
                    {data.rooms.map((room: WcRoom) => (
                      <RoomCard key={room.id} room={room} />
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-white/30 text-sm py-6">No public rooms found.</p>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* My Rooms */}
      {authed && myRoomsData && myRoomsData.rooms.length > 0 && (
        <section className="relative z-10 max-w-2xl mx-auto px-4 pb-8 animate-in fade-in-0 slide-in-from-bottom-4 duration-500 delay-50">
          <div className="flex items-center gap-2 mb-3">
            <Trophy className="w-3.5 h-3.5 text-yellow-400" />
            <span className="text-xs font-bold uppercase tracking-widest text-yellow-400">My Rooms</span>
          </div>
          <div className="space-y-2">
            {myRoomsData.rooms.map(room => (
              <MyRoomCard key={room.id} room={room} />
            ))}
          </div>
        </section>
      )}

      {/* Today / Up next */}
      {featuredMatches.length > 0 && (
        <section className="relative z-10 max-w-2xl mx-auto px-4 pb-8 animate-in fade-in-0 slide-in-from-bottom-4 duration-500 delay-100">
          <div className="flex items-center gap-2 mb-3">
            <Clock className="w-3.5 h-3.5 text-yellow-400" />
            <span className="text-xs font-bold uppercase tracking-widest text-yellow-400">{sectionLabel}</span>
          </div>
          <div className="space-y-2">
            {featuredMatches.map(m => (
              <MatchPreviewCard key={m.id} match={m} />
            ))}
          </div>
        </section>
      )}

      {/* Stats + bottom content */}
      <section className="relative z-10 max-w-2xl mx-auto px-4 pb-20">
        {!query && (
          <div className="mt-12 grid grid-cols-3 gap-3 text-center animate-in fade-in-0 slide-in-from-bottom-4 duration-700 delay-200">
            {[
              { icon: '⚽', label: '104', sub: 'Matches' },
              { icon: '🏆', label: '7', sub: 'Stages' },
              { icon: '🌍', label: '48', sub: 'Teams' },
            ].map(stat => (
              <motion.div
                key={stat.label}
                whileHover={{ scale: 1.04, y: -2 }}
                className="card-gradient-border rounded-2xl p-4"
              >
                <div className="text-2xl mb-1">{stat.icon}</div>
                <div className="font-display text-3xl text-yellow-400">{stat.label}</div>
                <div className="text-white/40 text-xs uppercase tracking-widest font-semibold">{stat.sub}</div>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </Layout>
  )
}

function MatchPreviewCard({ match }: { match: WcMatch }) {
  const kickoff = new Date(match.kickoffTime)
  const isLive = match.status === 'SCHEDULED' && kickoff <= new Date()
  const isCompleted = match.status === 'COMPLETED'

  return (
    <div className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-4 py-3">
      {/* Home */}
      <div className="flex-1 flex items-center gap-2 justify-end min-w-0">
        <span className="text-sm font-semibold text-white truncate text-right">
          {match.homeTeam ?? 'TBD'}
        </span>
        <TeamFlag team={match.homeTeam ?? ''} size={40} className="w-8 h-6 rounded flex-none" />
      </div>

      {/* Score / time */}
      <div className="flex flex-col items-center flex-none w-20 text-center">
        {isCompleted ? (
          <span className="text-white font-bold tabular-nums text-sm">
            {match.homeGoals} – {match.awayGoals}
          </span>
        ) : (
          <>
            <span className={`text-xs font-bold tabular-nums ${isLive ? 'text-green-400 animate-pulse' : 'text-white/70'}`}>
              {isLive ? 'LIVE' : kickoff.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
            </span>
            <span className="text-white/30 text-[10px]">
              {kickoff.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </span>
          </>
        )}
      </div>

      {/* Away */}
      <div className="flex-1 flex items-center gap-2 min-w-0">
        <TeamFlag team={match.awayTeam ?? ''} size={40} className="w-8 h-6 rounded flex-none" />
        <span className="text-sm font-semibold text-white truncate">
          {match.awayTeam ?? 'TBD'}
        </span>
      </div>
    </div>
  )
}

function RoomCard({ room }: { room: WcRoom }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const go = () => {
    qc.setQueryData(['room', room.id], {
      id: room.id,
      name: room.name,
      inviteCode: room.inviteCode,
      memberCount: room.memberCount,
      isPublic: room.isPublic,
    })
    navigate(`/room/${room.id}`)
  }
  return (
    <div
      onClick={go}
      className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl px-4 py-3 cursor-pointer hover:bg-white/10 transition-colors"
    >
      <div>
        <div className="font-semibold text-white text-sm">{room.name}</div>
        <div className="text-white/40 text-xs flex items-center gap-1 mt-0.5">
          <Users className="w-3 h-3" />
          {room.memberCount} members
        </div>
      </div>
      <div className="text-xs text-white/30 font-mono">{room.inviteCode}</div>
    </div>
  )
}

function MyRoomCard({ room }: { room: WcRoom & { totalPoints: number; createdBy: string } }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const isCreator = room.createdBy === getEmail()

  const goToRoom = () => {
    // Pre-populate cache so RoomPage never shows "not found" on fresh nav
    qc.setQueryData(['room', room.id], {
      id: room.id,
      name: room.name,
      inviteCode: room.inviteCode,
      memberCount: room.memberCount,
      isPublic: room.isPublic,
    })
    navigate(`/room/${room.id}`)
  }
  const { mutate: leave, isPending } = useMutation({
    mutationFn: () => leaveRoom(room.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rooms', 'mine'] })
      toast.success(`Left ${room.name}`)
    },
    onError: (err: Error) => toast.error(err.message),
  })

  return (
    <div className="flex items-center justify-between bg-yellow-400/5 border border-yellow-400/20 rounded-xl px-4 py-3">
      <div
        className="flex-1 cursor-pointer"
        onClick={goToRoom}
      >
        <div className="font-semibold text-white text-sm">{room.name}</div>
        <div className="text-white/40 text-xs flex items-center gap-1 mt-0.5">
          <Users className="w-3 h-3" />
          {room.memberCount} members
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="text-right cursor-pointer mr-1" onClick={goToRoom}>
          <div className="font-black text-yellow-400 text-sm tabular-nums">
            {room.totalPoints}
            <span className="text-white/30 font-normal text-xs ml-1">pts</span>
          </div>
          <div className="text-white/20 font-mono text-xs">{room.inviteCode}</div>
        </div>
        <motion.button
          whileTap={{ scale: 0.93 }}
          onClick={(e) => { e.stopPropagation(); navigate(`/room/${room.id}/predict`) }}
          className="text-xs font-bold px-3 py-1.5 rounded-full bg-yellow-400/10 text-yellow-400 hover:bg-yellow-400/20 transition-colors"
        >
          ⚡ Predict
        </motion.button>
        {!isCreator && (
          <ConfirmInline
            message="Leave?"
            confirmLabel="Leave"
            onConfirm={leave}
            disabled={isPending}
          >
            <motion.button
              whileTap={{ scale: 0.93 }}
              disabled={isPending}
              className="text-xs font-bold px-3 py-1.5 rounded-full text-white/20 hover:text-red-400 hover:bg-red-400/10 transition-colors disabled:opacity-40"
            >
              Leave
            </motion.button>
          </ConfirmInline>
        )}
      </div>
    </div>
  )
}
