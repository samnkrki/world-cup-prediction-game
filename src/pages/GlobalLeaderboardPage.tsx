import { useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Search, Medal, RefreshCw, Trophy } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import Layout from '@/components/Layout'
import { getGlobalLeaderboard, getBracketLeaderboard } from '@/lib/api'
import { useDebounce } from '@/hooks/useDebounce'

const listVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
}

const rowVariants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 },
}

function rankStyle(rank: number): string {
  if (rank === 1) return 'card-gradient-border glow-yellow px-5 py-4'
  if (rank === 2) return 'bg-linear-to-br from-slate-300/10 to-slate-400/5 border-slate-300/30 px-4 py-3'
  if (rank === 3) return 'bg-linear-to-br from-amber-700/15 to-amber-800/5 border-amber-700/30 px-4 py-3'
  return 'bg-white/5 border-white/10 px-4 py-3'
}

function RankBadge({ rank }: { rank: number }) {
  if (rank <= 3) {
    return (
      <Medal className={`w-5 h-5 mx-auto ${
        rank === 1 ? 'text-yellow-400' :
        rank === 2 ? 'text-slate-300' : 'text-amber-600'
      }`} />
    )
  }
  return <span className="text-white/30 text-sm font-mono">#{rank}</span>
}

function LoadMoreButton({ onClick, loading }: { onClick: () => void; loading: boolean }) {
  return (
    <div className="pt-4 flex justify-center">
      <Button
        variant="outline"
        className="border-white/20 text-white/60 hover:bg-white/10"
        disabled={loading}
        onClick={onClick}
      >
        {loading ? <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Loading…</> : 'Load more'}
      </Button>
    </div>
  )
}

function PredictionsTab({ search }: { search: string }) {
  const debouncedSearch = useDebounce(search, 400)
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['leaderboard', 'global', debouncedSearch],
    queryFn: ({ pageParam }) => getGlobalLeaderboard(pageParam, debouncedSearch),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })

  const entries = data?.pages.flatMap(p => p.entries) ?? []

  return (
    <>
      {isLoading && (
        <div className="space-y-2">
          {[0, 1, 2].map(i => (
            <div key={i} className="h-14 rounded-xl bg-white/5 border border-white/10 animate-pulse" style={{ opacity: 1 - i * 0.2 }} />
          ))}
        </div>
      )}
      <AnimatePresence mode="wait">
        {!isLoading && (
          <motion.div key={debouncedSearch} className="space-y-2" variants={listVariants} initial="hidden" animate="show" exit={{ opacity: 0, transition: { duration: 0.15 } }}>
            {entries.length === 0 && <p className="text-white/30 text-center py-10 text-sm">No players yet.</p>}
            {entries.map(entry => (
              <motion.div
                key={entry.email}
                variants={rowVariants}
                whileHover={{ scale: 1.02, transition: { duration: 0.15 } }}
                whileTap={{ scale: 0.97 }}
                className={`flex items-center gap-4 rounded-xl border transition-colors ${rankStyle(entry.rank)}`}
              >
                <div className="w-8 text-center"><RankBadge rank={entry.rank} /></div>
                <div className="flex-1">
                  <div className={entry.rank === 1 ? 'font-display text-xl text-white' : 'font-semibold text-white text-sm'}>
                    {entry.rank === 1 && <span className="mr-1">👑</span>}
                    {entry.displayName}
                  </div>
                  <div className="text-white/30 text-xs">{entry.email}</div>
                </div>
                <div className="font-black text-yellow-400 tabular-nums">
                  <motion.span key={entry.totalPoints} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }}>
                    {entry.totalPoints}
                  </motion.span>
                  <span className="text-white/30 font-normal text-xs ml-1">pts</span>
                </div>
              </motion.div>
            ))}
            {hasNextPage && <LoadMoreButton onClick={() => fetchNextPage()} loading={isFetchingNextPage} />}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

function BracketTab({ search }: { search: string }) {
  const debouncedSearch = useDebounce(search, 400)
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['leaderboard', 'bracket', debouncedSearch],
    queryFn: ({ pageParam }) => getBracketLeaderboard(pageParam, debouncedSearch),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })

  const entries = data?.pages.flatMap(p => p.entries) ?? []
  const scored = entries.some(e => e.pointsAwarded != null)

  return (
    <>
      {!scored && !isLoading && entries.length > 0 && (
        <div className="mb-4 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white/40 text-sm text-center">
          Bracket scoring not released yet — results shown after tournament ends.
        </div>
      )}
      {isLoading && (
        <div className="space-y-2">
          {[0, 1, 2].map(i => (
            <div key={i} className="h-14 rounded-xl bg-white/5 border border-white/10 animate-pulse" style={{ opacity: 1 - i * 0.2 }} />
          ))}
        </div>
      )}
      <AnimatePresence mode="wait">
        {!isLoading && (
          <motion.div key={debouncedSearch} className="space-y-2" variants={listVariants} initial="hidden" animate="show" exit={{ opacity: 0, transition: { duration: 0.15 } }}>
            {entries.length === 0 && <p className="text-white/30 text-center py-10 text-sm">No bracket submissions yet.</p>}
            {entries.map(entry => (
              <motion.div
                key={entry.email}
                variants={rowVariants}
                whileHover={{ scale: 1.02, transition: { duration: 0.15 } }}
                whileTap={{ scale: 0.97 }}
                className={`flex items-center gap-4 rounded-xl border transition-colors ${rankStyle(entry.rank)}`}
              >
                <div className="w-8 text-center"><RankBadge rank={entry.rank} /></div>
                <div className="flex-1">
                  <div className={entry.rank === 1 ? 'font-display text-xl text-white' : 'font-semibold text-white text-sm'}>
                    {entry.rank === 1 && entry.pointsAwarded != null && <span className="mr-1">🏆</span>}
                    {entry.displayName}
                  </div>
                  <div className="text-white/30 text-xs">{entry.email}</div>
                </div>
                <div className="font-black tabular-nums">
                  {entry.pointsAwarded != null ? (
                    <motion.span key={entry.pointsAwarded} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }} className="text-yellow-400">
                      {entry.pointsAwarded}
                      <span className="text-white/30 font-normal text-xs ml-1">pts</span>
                    </motion.span>
                  ) : (
                    <span className="text-white/20 text-sm font-normal">pending</span>
                  )}
                </div>
              </motion.div>
            ))}
            {hasNextPage && <LoadMoreButton onClick={() => fetchNextPage()} loading={isFetchingNextPage} />}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

export default function GlobalLeaderboardPage() {
  const [tab, setTab] = useState<'predictions' | 'bracket'>('predictions')
  const [search, setSearch] = useState('')

  return (
    <Layout>
      <div className="max-w-2xl mx-auto px-4 py-12">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
          <div className="text-5xl mb-3 text-center">🌍</div>
          <h1 className="font-display text-6xl text-center text-white mb-1">LEADERBOARD</h1>
          <p className="text-white/40 text-center text-sm mb-6">All predictors, ranked globally</p>

          {/* Tabs */}
          <div className="flex gap-1 p-1 rounded-xl bg-white/5 border border-white/10 mb-6">
            <button
              onClick={() => setTab('predictions')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition-colors ${
                tab === 'predictions' ? 'bg-yellow-400 text-black' : 'text-white/50 hover:text-white'
              }`}
            >
              <Medal className="w-4 h-4" /> Match Predictions
            </button>
            <button
              onClick={() => setTab('bracket')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition-colors ${
                tab === 'bracket' ? 'bg-yellow-400 text-black' : 'text-white/50 hover:text-white'
              }`}
            >
              <Trophy className="w-4 h-4" /> Bracket Picks
            </button>
          </div>

          {/* Search */}
          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
            <Input
              value={search}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
              placeholder="Search by name…"
              className="pl-9 bg-white/5 border-white/10 text-white placeholder:text-white/30 rounded-full"
            />
          </div>

          {tab === 'predictions' && <PredictionsTab search={search} />}
          {tab === 'bracket' && <BracketTab search={search} />}
        </motion.div>
      </div>
    </Layout>
  )
}
