import { useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Search, Medal, RefreshCw } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import Layout from '@/components/Layout'
import { getGlobalLeaderboard } from '@/lib/api'
import { useDebounce } from '@/hooks/useDebounce'

const listVariants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.04,
    },
  },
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

export default function GlobalLeaderboardPage() {
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 400)

  const {
    data,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ['leaderboard', 'global', debouncedSearch],
    queryFn: ({ pageParam }) => getGlobalLeaderboard(pageParam, debouncedSearch),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })

  const entries = data?.pages.flatMap(p => p.entries) ?? []

  return (
    <Layout>
      <div className="max-w-2xl mx-auto px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="text-5xl mb-3 text-center">🌍</div>
          <h1 className="font-display text-6xl text-center text-white mb-1">LEADERBOARD</h1>
          <p className="text-white/40 text-center text-sm mb-8">All predictors, ranked globally</p>

          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
            <Input
              value={search}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
              placeholder="Search by name…"
              className="pl-9 bg-white/5 border-white/10 text-white placeholder:text-white/30 rounded-full"
            />
          </div>

          {isLoading && (
            <div className="space-y-2">
              {[0, 1, 2].map(i => (
                <div
                  key={i}
                  className="h-14 rounded-xl bg-white/5 border border-white/10 animate-pulse"
                  style={{ opacity: 1 - i * 0.2 }}
                />
              ))}
            </div>
          )}

          <AnimatePresence mode="wait">
            {!isLoading && (
              <motion.div
                key={debouncedSearch}
                className="space-y-2"
                variants={listVariants}
                initial="hidden"
                animate="show"
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
              >
                {entries.length === 0 && (
                  <p className="text-white/30 text-center py-10 text-sm">No players yet.</p>
                )}
                {entries.map(entry => (
                  <motion.div
                    key={entry.email}
                    variants={rowVariants}
                    whileHover={{ scale: 1.02, transition: { duration: 0.15 } }}
                    whileTap={{ scale: 0.97 }}
                    className={`flex items-center gap-4 rounded-xl border transition-colors ${rankStyle(entry.rank)}`}
                  >
                    <div className="w-8 text-center">
                      {entry.rank <= 3 ? (
                        <Medal className={`w-5 h-5 mx-auto ${
                          entry.rank === 1 ? 'text-yellow-400' :
                          entry.rank === 2 ? 'text-slate-300' : 'text-amber-600'
                        }`} />
                      ) : (
                        <span className="text-white/30 text-sm font-mono">#{entry.rank}</span>
                      )}
                    </div>
                    <div className="flex-1">
                      <div className={entry.rank === 1 ? 'font-display text-xl text-white' : 'font-semibold text-white text-sm'}>
                        {entry.rank === 1 && <span className="mr-1">👑</span>}
                        {entry.displayName}
                      </div>
                      <div className="text-white/30 text-xs">{entry.email}</div>
                    </div>
                    <div className="font-black text-yellow-400 tabular-nums">
                      <motion.span
                        key={entry.totalPoints}
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.3 }}
                      >
                        {entry.totalPoints}
                      </motion.span>
                      <span className="text-white/30 font-normal text-xs ml-1">pts</span>
                    </div>
                  </motion.div>
                ))}

                {hasNextPage && (
                  <div className="pt-4 flex justify-center">
                    <Button
                      variant="outline"
                      className="border-white/20 text-white/60 hover:bg-white/10"
                      disabled={isFetchingNextPage}
                      onClick={() => fetchNextPage()}
                    >
                      {isFetchingNextPage ? (
                        <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Loading…</>
                      ) : (
                        'Load more'
                      )}
                    </Button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </Layout>
  )
}
