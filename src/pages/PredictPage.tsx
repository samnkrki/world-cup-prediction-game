import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate, Navigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Lock, Zap, Trophy, Copy, Check, Users } from 'lucide-react'
import { toast } from 'sonner'
import { motion } from 'framer-motion'
import confetti from 'canvas-confetti'
import Layout from '@/components/Layout'
import { getMatches, getMyPredictions, upsertPrediction, deletePrediction, getRoom } from '@/lib/api'
import { isAuthenticated } from '@/lib/auth'
import { TeamFlag } from '@/components/ui/TeamFlag'
import type { WcMatch, WcOutcome, WcPrediction, WcMatchStage } from '@/types'
import { STAGE_LABEL, POINTS_BY_STAGE } from '@/types'

const stageContainerVariants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.015,
    },
  },
}

const matchItemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.2 } },
}

export default function PredictPage() {
  const { roomId } = useParams<{ roomId: string }>()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [codeCopied, setCodeCopied] = useState(false)

  const { data: room } = useQuery({
    queryKey: ['room', roomId],
    queryFn: () => getRoom(roomId!),
    enabled: !!roomId,
  })

  const { data: matchData } = useQuery({
    queryKey: ['matches'],
    queryFn: () => getMatches(),
  })

  const { data: predData } = useQuery({
    queryKey: ['predictions'],
    queryFn: () => getMyPredictions(),
  })

  const { mutate: predict } = useMutation<
    { prediction: WcPrediction } | { ok: boolean },
    Error,
    { matchId: string; outcome: WcOutcome | null },
    { previous: { predictions: WcPrediction[] } | undefined }
  >({
    mutationFn: ({ matchId, outcome }) =>
      outcome ? upsertPrediction(matchId, outcome) : deletePrediction(matchId),
    onMutate: async ({ matchId, outcome }) => {
      await qc.cancelQueries({ queryKey: ['predictions'] })
      const previous = qc.getQueryData<{ predictions: WcPrediction[] }>(['predictions'])
      qc.setQueryData<{ predictions: WcPrediction[] }>(['predictions'], old => {
        const preds = old?.predictions ?? []
        if (!outcome) {
          return { predictions: preds.filter(p => p.matchId !== matchId) }
        }
        const exists = preds.find(p => p.matchId === matchId)
        const updated = exists
          ? preds.map(p => p.matchId === matchId ? { ...p, predictedOutcome: outcome } : p)
          : [...preds, { id: `opt-${matchId}`, matchId, predictedOutcome: outcome, pointsAwarded: null } as WcPrediction]
        return { predictions: updated }
      })
      return { previous }
    },
    onError: (err: Error, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(['predictions'], ctx.previous)
      toast.error(err.message)
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['predictions'] })
    },
  })

  // Track which correct predictions have already fired confetti
  const celebratedRef = useRef<Set<string>>(new Set())

  const matchesLoading = !matchData
  const predsLoading = !predData

  const matches = matchData?.matches ?? []
  const predictions = predData?.predictions ?? []
  const predMap = new Map(predictions.map((p: WcPrediction) => [p.matchId, p]))

  // Confetti when new correct predictions appear
  useEffect(() => {
    predictions.forEach((p: WcPrediction) => {
      if (
        p.pointsAwarded != null &&
        p.pointsAwarded > 0 &&
        !celebratedRef.current.has(p.id)
      ) {
        celebratedRef.current.add(p.id)
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#facc15', '#ffffff', '#16a34a'],
        })
      }
    })
  }, [predictions])

  // Group matches by stage in order
  const stageOrder: WcMatchStage[] = ['GROUP', 'R32', 'R16', 'QF', 'SF', 'THIRD', 'FINAL']
  const byStage = stageOrder
    .map(stage => ({
      stage,
      matches: matches.filter((m: WcMatch) => m.stage === stage),
    }))
    .filter(s => s.matches.length > 0)

  // Group stage: further group by group letter
  const groupLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L']

  if (!isAuthenticated()) return <Navigate to={`/join?roomId=${roomId}`} replace />

  return (
    <Layout>
      <div className="max-w-2xl mx-auto px-4 py-10">
        {/* Mode tabs */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="flex gap-1 bg-white/5 border border-white/10 rounded-full p-1 mb-8 w-fit"
        >
          <motion.button
            whileTap={{ scale: 0.95 }}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-semibold bg-yellow-400 text-black"
          >
            <Zap className="w-3.5 h-3.5" />
            Match-by-Match
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate(`/room/${roomId}/bracket`)}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-semibold text-white/50 hover:text-white transition-colors"
          >
            <Trophy className="w-3.5 h-3.5" />
            Bracket
          </motion.button>
        </motion.div>

        {/* Room info strip */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
          className="flex items-center justify-between mb-6 gap-4 flex-wrap"
        >
          <div>
            <h1 className="font-display text-4xl text-white">{room?.name ?? '…'}</h1>
            <p className="text-white/40 text-sm mt-0.5">
              Tap a team flag to predict. Locks 1 hr before kickoff.
            </p>
          </div>
          {room?.inviteCode && (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                navigator.clipboard.writeText(room.inviteCode)
                setCodeCopied(true)
                setTimeout(() => setCodeCopied(false), 2000)
              }}
              className="flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-3 py-1.5 transition-colors flex-none"
              title="Copy invite code"
            >
              <Users className="w-3.5 h-3.5 text-white/30" />
              <span className="font-mono font-bold text-white tracking-widest text-sm">{room.inviteCode}</span>
              {codeCopied
                ? <Check className="w-3.5 h-3.5 text-green-400" />
                : <Copy className="w-3.5 h-3.5 text-white/30" />
              }
            </motion.button>
          )}
        </motion.div>

        {(matchesLoading || predsLoading) && (
          <div className="space-y-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="animate-pulse rounded-xl border border-white/10 bg-white/5 px-4 py-5" style={{ opacity: 1 - i * 0.12 }}>
                <div className="flex gap-3 items-center">
                  <div className="flex-1 h-12 bg-white/10 rounded-xl" />
                  <div className="w-12 h-6 bg-white/10 rounded" />
                  <div className="flex-1 h-12 bg-white/10 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        )}

        {byStage.map(({ stage, matches: stageMatches }, stageIndex) => (
          <section key={stage} className="mb-10">
            <motion.h2
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.35, delay: stageIndex * 0.04, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-3 mb-4"
            >
              <span className="text-sm font-bold text-white/60 uppercase tracking-wider">
                {STAGE_LABEL[stage]}
              </span>
              <span className="text-xs bg-yellow-400/20 text-yellow-400 px-2 py-0.5 rounded-full font-semibold">
                +{POINTS_BY_STAGE[stage]} pts
              </span>
            </motion.h2>

            {stage === 'GROUP'
              ? groupLetters.map(letter => {
                  const groupMatches = stageMatches.filter((m: WcMatch) => m.group === letter)
                  if (!groupMatches.length) return null
                  return (
                    <div key={letter} className="mb-6">
                      <div className="text-xs text-white/30 uppercase tracking-widest mb-2 pl-1">
                        Group {letter}
                      </div>
                      <motion.div
                        className="space-y-2"
                        variants={stageContainerVariants}
                        initial="hidden"
                        animate="show"
                      >
                        {groupMatches.map((m: WcMatch) => (
                          <motion.div key={m.id} variants={matchItemVariants}>
                            <MatchCard
                              match={m}
                              prediction={predMap.get(m.id)}
                              pending={false}
                              onPick={(outcome) => {
                                const current = predMap.get(m.id)?.predictedOutcome
                                predict({ matchId: m.id, outcome: current === outcome ? null : outcome })
                              }}
                            />
                          </motion.div>
                        ))}
                      </motion.div>
                    </div>
                  )
                })
              : (
                <motion.div
                  className="space-y-2"
                  variants={stageContainerVariants}
                  initial="hidden"
                  animate="show"
                >
                  {stageMatches.map((m: WcMatch) => (
                    <motion.div key={m.id} variants={matchItemVariants}>
                      <MatchCard
                        match={m}
                        prediction={predMap.get(m.id)}
                        pending={false}
                        onPick={(outcome) => {
                          const current = predMap.get(m.id)?.predictedOutcome
                          predict({ matchId: m.id, outcome: current === outcome ? null : outcome })
                        }}
                      />
                    </motion.div>
                  ))}
                </motion.div>
              )}
          </section>
        ))}
      </div>
    </Layout>
  )
}

interface MatchCardProps {
  match: WcMatch
  prediction: WcPrediction | undefined
  pending: boolean
  onPick: (outcome: WcOutcome) => void
}

function MatchCard({ match, prediction, pending, onPick }: MatchCardProps) {
  const isKnockout = match.stage !== 'GROUP'
  const canDraw = !isKnockout
  const picked = prediction?.predictedOutcome
  const locked = match.isLocked
  const completed = match.status === 'COMPLETED'

  const homeTeam = match.homeTeam ?? 'TBD'
  const awayTeam = match.awayTeam ?? 'TBD'
  const teamsUnknown = !match.homeTeam || !match.awayTeam

  const correct = completed && picked && picked === match.outcome
  const wrong = completed && picked && picked !== match.outcome

  return (
    <div
      className={`rounded-xl border px-4 py-3 transition-colors hover:scale-[1.01] ${
        correct ? 'bg-green-500/10 border-green-500/30' :
        wrong   ? 'bg-red-500/10 border-red-500/20' :
                  'bg-white/5 border-white/10 hover:bg-white/8'
      }`}
      style={{ transition: 'transform 0.15s, background-color 0.15s' }}
    >
      {/* Kickoff + venue */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-white/30">
          {new Date(match.kickoffTime).toLocaleDateString(undefined, {
            month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
          })}
        </span>
        <span className="text-xs text-white/20 truncate max-w-36">{match.venue}</span>
      </div>

      {/* Teams + picker */}
      {teamsUnknown && (
        <div className="text-xs text-white/30 text-center py-2 italic">Teams TBD — predictions open once confirmed</div>
      )}
      <div className="flex items-center gap-2">
        {/* Home team */}
        <TeamButton
          team={homeTeam}
          active={picked === 'HOME'}
          disabled={locked || pending || completed || teamsUnknown}
          onClick={() => onPick('HOME')}
          resultHighlight={completed ? match.outcome === 'HOME' : null}
        />

        {/* Draw (group stage only) */}
        {canDraw && (
          <motion.button
            whileTap={{ scale: 0.95 }}
            disabled={locked || pending || completed || teamsUnknown}
            onClick={() => onPick('DRAW')}
            className={`flex-none px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              picked === 'DRAW'
                ? 'bg-yellow-400 text-black'
                : 'bg-white/5 text-white/40 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed'
            }`}
          >
            Draw
          </motion.button>
        )}

        {/* Away team */}
        <TeamButton
          team={awayTeam}
          active={picked === 'AWAY'}
          disabled={locked || pending || completed || teamsUnknown}
          onClick={() => onPick('AWAY')}
          resultHighlight={completed ? match.outcome === 'AWAY' : null}
        />

        {/* Status indicators */}
        {locked && !completed && (
          <Lock className="w-3.5 h-3.5 text-white/20 ml-auto flex-none" />
        )}
        {completed && (
          <span className={`ml-auto text-xs font-bold flex-none ${correct ? 'text-green-400' : 'text-red-400'}`}>
            {correct ? `+${prediction?.pointsAwarded ?? 0}` : '✗'}
          </span>
        )}
      </div>

      {/* Score (if completed) */}
      {completed && match.homeGoals !== null && (
        <div className="mt-2 text-center text-xs text-white/30">
          {match.homeGoals} – {match.awayGoals}
        </div>
      )}
    </div>
  )
}

interface TeamButtonProps {
  team: string
  active: boolean
  disabled: boolean
  onClick: () => void
  resultHighlight: boolean | null
}

function TeamButton({ team, active, disabled, onClick, resultHighlight }: TeamButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex-1 flex flex-col items-center gap-1 py-2 px-2 rounded-xl text-xs font-semibold transition-all active:scale-95 ${
        active
          ? 'bg-yellow-400/20 border border-yellow-400/50 text-yellow-300 scale-[1.03]'
          : resultHighlight
          ? 'bg-green-500/20 border border-green-500/30 text-green-300'
          : 'bg-white/5 border border-transparent text-white/60 hover:bg-white/10 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed'
      }`}
    >
      <TeamFlag team={team} size={40} className="w-8 h-6 rounded" />
      <span className="truncate w-full text-center">{team}</span>
    </button>
  )
}
