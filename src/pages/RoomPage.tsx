import { useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Medal, Users, Share2, Zap, Trophy, Copy, Check, RefreshCw, Trash2, UserMinus } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { ConfirmInline } from '@/components/ui/ConfirmInline'
import Layout from '@/components/Layout'
import { getRoom, getRoomLeaderboard, regenerateInviteCode, deleteRoom, removeMember } from '@/lib/api'
import { isAuthenticated, getEmail } from '@/lib/auth'
import { toast } from 'sonner'

const listVariants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.05,
    },
  },
}

const rowVariants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 },
}

export default function RoomPage() {
  const { roomId } = useParams<{ roomId: string }>()
  const navigate = useNavigate()
  const authed = isAuthenticated()
  const [codeCopied, setCodeCopied] = useState(false)

  const copyInviteCode = () => {
    if (!room?.inviteCode) return
    navigator.clipboard.writeText(room.inviteCode)
    setCodeCopied(true)
    setTimeout(() => setCodeCopied(false), 2000)
  }

  const { data: room, isError: roomError, isPending: roomPending, error: roomErr } = useQuery({
    queryKey: ['room', roomId],
    queryFn: () => getRoom(roomId!),
    enabled: !!roomId,
    staleTime: 10 * 60_000,
    gcTime: 30 * 60_000,
    retry: 2,                          // retry twice — covers race conditions & transient 404s
    retryDelay: attempt => attempt * 800, // 0ms, 800ms, 1600ms
  })

  const { data: lb, isLoading } = useQuery({
    queryKey: ['leaderboard', 'room', roomId],
    queryFn: () => getRoomLeaderboard(roomId!),
    enabled: !!roomId && !roomError,  // don't fetch if room already errored
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  })

  // Track first data load so stagger only fires once, not on every background refetch
  const hasAnimated = useRef(false)
  if (lb?.entries && !hasAnimated.current) hasAnimated.current = true

  const myEmail = getEmail()
  const isCreator = !!room && !!myEmail && room.createdBy === myEmail
  const qc = useQueryClient()

  const { mutate: regenCode, isPending: regenPending } = useMutation({
    mutationFn: () => regenerateInviteCode(roomId!),
    onSuccess: ({ inviteCode }) => {
      qc.setQueryData(['room', roomId], (old: typeof room) => old ? { ...old, inviteCode } : old)
      toast.success(`New code: ${inviteCode}`)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const { mutate: doDeleteRoom, isPending: deletePending } = useMutation({
    mutationFn: () => deleteRoom(roomId!),
    onSuccess: () => { toast.success('Room deleted'); navigate('/') },
    onError: (e: Error) => toast.error(e.message),
  })

  const { mutate: kickMember } = useMutation({
    mutationFn: (email: string) => removeMember(roomId!, email),
    onSuccess: (_, email) => {
      qc.invalidateQueries({ queryKey: ['leaderboard', 'room', roomId] })
      qc.setQueryData(['room', roomId], (old: typeof room) =>
        old ? { ...old, memberCount: old.memberCount - 1 } : old
      )
      toast.success(`Removed ${email}`)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const shareRoom = () => {
    const base = window.location.origin
    const link = `${base}/join?inviteCode=${room?.inviteCode ?? ''}`
    navigator.clipboard.writeText(link)
    toast.success('Invite link copied!')
  }

  if (roomPending) {
    return (
      <Layout>
        <div className="max-w-2xl mx-auto px-4 py-12 space-y-6 animate-pulse">
          <div className="h-8 w-48 bg-white/10 rounded-lg" />
          <div className="h-4 w-24 bg-white/5 rounded" />
          <div className="h-10 w-36 bg-white/10 rounded-lg" />
          <div className="space-y-2 pt-4">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="h-14 rounded-xl bg-white/5 border border-white/10" style={{ opacity: 1 - i * 0.18 }} />
            ))}
          </div>
        </div>
      </Layout>
    )
  }

  if (roomError) {
    const is404 = roomErr instanceof Error && (roomErr as Error & { status?: number }).status === 404
    return (
      <Layout>
        <div className="max-w-2xl mx-auto px-4 py-24 text-center">
          <div className="text-5xl mb-4">{is404 ? '🚫' : '⚠️'}</div>
          <h1 className="text-2xl font-black text-white mb-2">
            {is404 ? 'Room not found' : 'Could not load room'}
          </h1>
          <p className="text-white/40 text-sm mb-6">
            {is404
              ? 'This room may have been deleted or the link is invalid.'
              : 'Network error — check your connection and try again.'}
          </p>
          <div className="flex gap-3 justify-center">
            {!is404 && (
              <motion.div whileTap={{ scale: 0.95 }}>
                <Button
                  variant="outline"
                  className="border-white/20 text-white hover:bg-white/10 rounded-full"
                  onClick={() => window.location.reload()}
                >
                  Retry
                </Button>
              </motion.div>
            )}
            <motion.div whileTap={{ scale: 0.95 }}>
              <Button
                onClick={() => navigate('/')}
                className="bg-yellow-400 text-black hover:bg-yellow-300 font-bold rounded-full"
              >
                Go home
              </Button>
            </motion.div>
          </div>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="max-w-2xl mx-auto px-4 py-12">
        {/* Header */}
        <motion.div
          className="mb-8"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h1 className="font-display text-4xl text-white">
                {room?.name ?? '…'}
              </h1>
              <div className="flex items-center gap-2 mt-1 text-white/40 text-sm">
                <Users className="w-4 h-4" />
                {room?.memberCount ?? 0} members
              </div>
              <div className="mt-3">
                <div className="text-white/30 text-xs uppercase tracking-widest mb-1">Invite code</div>
                {room?.inviteCode ? (
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={copyInviteCode}
                    className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/15 border border-white/20 rounded-lg px-4 py-2 transition-colors"
                    title="Click to copy invite code"
                  >
                    <span className="font-mono font-bold text-yellow-400 tracking-widest text-base">{room.inviteCode}</span>
                    {codeCopied
                      ? <Check className="w-4 h-4 text-green-400" />
                      : <Copy className="w-4 h-4 text-white/40" />
                    }
                  </motion.button>
                ) : (
                  <div className="text-white/20 text-sm">Loading…</div>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <motion.div whileTap={{ scale: 0.95 }}>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-white/20 text-white/60 hover:bg-white/10 rounded-full"
                  onClick={shareRoom}
                >
                  <Share2 className="w-4 h-4 mr-1.5" />
                  Share
                </Button>
              </motion.div>
              {authed ? (
                <>
                  <motion.div whileTap={{ scale: 0.95 }}>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-white/20 text-white/60 hover:bg-white/10 rounded-full"
                      onClick={() => navigate(`/room/${roomId}/bracket`)}
                    >
                      <Trophy className="w-4 h-4 mr-1.5" />
                      Bracket
                    </Button>
                  </motion.div>
                  <motion.div whileTap={{ scale: 0.95 }}>
                    <Button
                      size="sm"
                      className="bg-yellow-400 text-black hover:bg-yellow-300 font-bold rounded-full"
                      onClick={() => navigate(`/room/${roomId}/predict`)}
                    >
                      <Zap className="w-4 h-4 mr-1.5" />
                      Predict
                    </Button>
                  </motion.div>
                </>
              ) : (
                <motion.div whileTap={{ scale: 0.95 }}>
                  <Button
                    size="sm"
                    className="bg-yellow-400 text-black hover:bg-yellow-300 font-bold rounded-full"
                    onClick={() => navigate(`/join?roomId=${roomId}`)}
                  >
                    Join Room
                  </Button>
                </motion.div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Creator controls */}
        {isCreator && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.1 }}
            className="mb-6 p-4 rounded-xl border border-yellow-400/20 bg-yellow-400/5"
          >
            <div className="text-xs font-bold text-yellow-400 uppercase tracking-widest mb-3">Room Controls</div>
            <div className="flex gap-2 flex-wrap">
              <ConfirmInline
                message="Old code stops working."
                confirmLabel="Regenerate"
                confirmClass="text-yellow-400 hover:bg-yellow-400/10"
                onConfirm={regenCode}
                disabled={regenPending}
              >
                <motion.div whileTap={{ scale: 0.95 }}>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={regenPending}
                    className="border-white/20 text-white/60 hover:bg-white/10 rounded-full text-xs gap-1.5 pointer-events-none"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Regenerate Code
                  </Button>
                </motion.div>
              </ConfirmInline>
              <ConfirmInline
                message="Cannot be undone."
                confirmLabel="Delete"
                onConfirm={doDeleteRoom}
                disabled={deletePending}
              >
                <motion.div whileTap={{ scale: 0.95 }}>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={deletePending}
                    className="border-red-400/30 text-red-400/70 hover:bg-red-400/10 hover:text-red-400 rounded-full text-xs gap-1.5 pointer-events-none"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Room
                  </Button>
                </motion.div>
              </ConfirmInline>
            </div>
          </motion.div>
        )}

        {/* Leaderboard */}
        <div>
          <h2 className="text-sm font-semibold text-white/40 uppercase tracking-wider mb-4">
            Leaderboard
          </h2>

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

          {lb?.entries && (
            <motion.div
              className="space-y-2"
              variants={listVariants}
              initial={hasAnimated.current ? false : 'hidden'}
              animate="show"
            >
              <AnimatePresence initial={false}>
              {lb.entries.length === 0 && (
                <p className="text-white/30 text-center py-10 text-sm">No members yet.</p>
              )}
              {lb.entries.map((entry, i) => (
                <motion.div
                  key={entry.email}
                  variants={rowVariants}
                  layout
                  whileHover={{ scale: 1.02, transition: { duration: 0.15 } }}
                  whileTap={{ scale: 0.97 }}
                  className={`flex items-center gap-4 rounded-xl px-4 py-3 border transition-colors ${
                    entry.isMe
                      ? 'bg-yellow-400/10 border-yellow-400/40 ring-1 ring-yellow-400/20'
                      : i === 0
                      ? 'card-gradient-border glow-yellow'
                      : i === 1
                      ? 'bg-white/5 border-slate-300/20'
                      : i === 2
                      ? 'bg-white/5 border-amber-700/30'
                      : 'bg-white/5 border-white/10'
                  }`}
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
                    <div className="font-semibold text-white text-sm">
                      {i === 0 && <span className="mr-1">👑</span>}
                      {entry.displayName}
                    </div>
                    <div className="text-white/30 text-xs">{entry.email}</div>
                  </div>
                  <div className="flex items-center gap-2">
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
                    {isCreator && entry.email !== myEmail && (
                      <ConfirmInline
                        message={`Remove ${entry.displayName}?`}
                        confirmLabel="Remove"
                        onConfirm={() => kickMember(entry.email)}
                      >
                        <button
                          className="p-1 rounded text-white/20 hover:text-red-400 hover:bg-red-400/10 transition-colors"
                          title="Remove member"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      </ConfirmInline>
                    )}
                  </div>
                </motion.div>
              ))}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </div>
    </Layout>
  )
}
