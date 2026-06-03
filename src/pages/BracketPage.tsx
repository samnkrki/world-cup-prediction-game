import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Lock, Save, Zap, Trophy } from 'lucide-react'
import { toast } from 'sonner'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import Layout from '@/components/Layout'
import { getMatches, getMyBracket, saveBracket, getBracketResults } from '@/lib/api'
import type { BracketResults } from '@/lib/api'
import { TeamFlag } from '@/components/ui/TeamFlag'
import { BRACKET_POINTS } from '@/types'
import type { WcMatch, GroupStagePick } from '@/types'

const GROUPS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L']
// R32 slot definitions — index maps to match number (73 + index)
const R32_SLOTS: Array<{ home: string; away: string }> = [
  { home: '2A', away: '2B' },
  { home: '1E', away: '3*' },
  { home: '1F', away: '2C' },
  { home: '1C', away: '2F' },
  { home: '1I', away: '3*' },
  { home: '2E', away: '2I' },
  { home: '1A', away: '3*' },
  { home: '1L', away: '3*' },
  { home: '1D', away: '3*' },
  { home: '1G', away: '3*' },
  { home: '2K', away: '2L' },
  { home: '1H', away: '2J' },
  { home: '1B', away: '3*' },
  { home: '1J', away: '2H' },
  { home: '1K', away: '3*' },
  { home: '2D', away: '2G' },
]

// R16 pairs: [r32Picks index of home, r32Picks index of away]
const R16_PAIRS: Array<[number, number]> = [
  [1, 4], [0, 2], [3, 5], [6, 7],
  [10, 11], [8, 9], [13, 15], [12, 14],
]

// QF pairs: [r16Picks index of home, r16Picks index of away]
const QF_PAIRS: Array<[number, number]> = [
  [0, 1], [4, 5], [2, 3], [6, 7],
]

// SF pairs: [qfPicks index of home, qfPicks index of away]
const SF_PAIRS: Array<[number, number]> = [
  [0, 1], [2, 3],
]

/** Maps slot string like "1A", "2B" to the user's group pick. "3*" → "Best 3rd (TBD)". */
function resolveSlot(slot: string, groupPicks: GroupStagePick[]): string {
  if (slot === '3*') return ''  // 3rd-place team unknown
  const m = slot.match(/^([12])([A-L])$/)
  if (!m) return ''
  const [, rank, group] = m
  const pick = groupPicks.find(p => p.group === group)
  if (!pick) return ''
  return rank === '1' ? (pick.winner || '') : (pick.runnerUp || '')
}

type BracketState = {
  groupPicks: GroupStagePick[]
  thirdSlotPicks: string[]
  r32Picks: string[]
  r16Picks: string[]
  qfPicks: string[]
  sfPicks: string[]
  finalPick: string
  thirdPick: string
}

const emptyBracket = (): BracketState => ({
  groupPicks: GROUPS.map(group => ({ group, winner: '', runnerUp: '' })),
  thirdSlotPicks: [],
  r32Picks: [],
  r16Picks: [],
  qfPicks: [],
  sfPicks: [],
  finalPick: '',
  thirdPick: '',
})

export default function BracketPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  const [bracket, setBracket] = useState<BracketState>(emptyBracket)

  const { data: matchData } = useQuery({
    queryKey: ['matches'],
    queryFn: () => getMatches(),
  })

  const { data: myBracket, isLoading: bracketLoading } = useQuery({
    queryKey: ['bracket'],
    queryFn: () => getMyBracket(),
  })

  const { data: resultsData } = useQuery({
    queryKey: ['bracket-results'],
    queryFn: () => getBracketResults(),
    staleTime: 60_000,
  })

  const results = resultsData?.results ?? null
  const bracketPointsAwarded = resultsData?.pointsAwarded ?? null

  useEffect(() => {
    if (myBracket?.bracket) {
      const b = myBracket.bracket
      setBracket({
        groupPicks: b.groupPicks,
        thirdSlotPicks: b.thirdSlotPicks ?? [],
        r32Picks: b.r32Picks,
        r16Picks: b.r16Picks,
        qfPicks: b.qfPicks,
        sfPicks: b.sfPicks,
        finalPick: b.finalPick,
        thirdPick: b.thirdPick,
      })
    }
  }, [myBracket])

  const isLocked = myBracket?.bracket?.isLocked ?? false
  const bracketReady = !bracketLoading

  const { mutate: save, isPending } = useMutation({
    mutationFn: () => saveBracket({ ...bracket }),
    onSuccess: () => {
      toast.success('Bracket saved!')
      qc.invalidateQueries({ queryKey: ['bracket'] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const matches = matchData?.matches ?? []

  // Teams per group from match data
  const teamsByGroup: Record<string, string[]> = {}
  GROUPS.forEach(g => {
    const groupMatches = matches.filter((m: WcMatch) => m.group === g)
    const teams = new Set<string>()
    groupMatches.forEach((m: WcMatch) => {
      if (m.homeTeam) teams.add(m.homeTeam)
      if (m.awayTeam) teams.add(m.awayTeam)
    })
    teamsByGroup[g] = [...teams]
  })

  const setGroupPick = (group: string, role: 'winner' | 'runnerUp', team: string) => {
    setBracket(b => ({
      ...b,
      groupPicks: b.groupPicks.map(p => {
        if (p.group !== group) return p
        const other = role === 'winner' ? 'runnerUp' : 'winner'
        return {
          ...p,
          [role]: team,
          // Clear the other slot if it had the same team
          [other]: p[other] === team ? '' : p[other],
        }
      }),
    }))
  }

  const setThirdSlotPick = (slotIndex: number, team: string) => {
    setBracket(b => {
      const picks = [...b.thirdSlotPicks]
      while (picks.length <= slotIndex) picks.push('')
      picks[slotIndex] = picks[slotIndex] === team ? '' : team
      return { ...b, thirdSlotPicks: picks }
    })
  }

  /**
   * Sets picks[matchIndex] = team for the given round.
   * Clicking the same team again deselects (sets to '').
   */
  const setKoPick = (round: 'r32Picks' | 'r16Picks' | 'qfPicks' | 'sfPicks', matchIndex: number, team: string) => {
    setBracket(b => {
      const current = [...(b[round] as string[])]
      while (current.length <= matchIndex) current.push('')
      current[matchIndex] = current[matchIndex] === team ? '' : team
      return { ...b, [round]: current }
    })
  }

  // Teams not picked as winner or runnerUp in any group — candidates for 3* slots
  const pickedTeams = new Set(
    bracket.groupPicks.flatMap(p => [p.winner, p.runnerUp].filter(Boolean))
  )
  const potentialThirdTeams = GROUPS.flatMap(g => teamsByGroup[g] ?? [])
    .filter(t => !pickedTeams.has(t))

  // Build matchup arrays from picks
  const r32Matchups = R32_SLOTS.map((slot, i) => {
    const homeIsThird = slot.home === '3*'
    const awayIsThird = slot.away === '3*'
    return {
      home: homeIsThird ? (bracket.thirdSlotPicks[i] ?? '') : resolveSlot(slot.home, bracket.groupPicks),
      away: awayIsThird ? (bracket.thirdSlotPicks[i] ?? '') : resolveSlot(slot.away, bracket.groupPicks),
      homeIsThird,
      awayIsThird,
      pick: bracket.r32Picks[i] ?? '',
    }
  })

  const r16Matchups = R16_PAIRS.map(([hi, ai], i) => ({
    home: bracket.r32Picks[hi] ?? '',
    away: bracket.r32Picks[ai] ?? '',
    pick: bracket.r16Picks[i] ?? '',
  }))

  const qfMatchups = QF_PAIRS.map(([hi, ai], i) => ({
    home: bracket.r16Picks[hi] ?? '',
    away: bracket.r16Picks[ai] ?? '',
    pick: bracket.qfPicks[i] ?? '',
  }))

  const sfMatchups = SF_PAIRS.map(([hi, ai], i) => ({
    home: bracket.qfPicks[hi] ?? '',
    away: bracket.qfPicks[ai] ?? '',
    pick: bracket.sfPicks[i] ?? '',
  }))

  // Count R32 slots that need a 3rd-place pick
  const thirdSlotCount = R32_SLOTS.filter(s => s.home === '3*' || s.away === '3*').length

  const groupStageComplete = bracket.groupPicks.every(p => p.winner && p.runnerUp)
  const r32Complete = bracket.r32Picks.filter(Boolean).length === 16
    && bracket.thirdSlotPicks.filter(Boolean).length >= thirdSlotCount
  const r16Complete = bracket.r16Picks.filter(Boolean).length === 8
  const qfComplete  = bracket.qfPicks.filter(Boolean).length === 4
  const sfComplete  = bracket.sfPicks.filter(Boolean).length === 2

  const completionPct = () => {
    const total = GROUPS.length * 2 + thirdSlotCount + 16 + 8 + 4 + 2 + 2
    const filled =
      bracket.groupPicks.filter(p => p.winner && p.runnerUp).length * 2 +
      bracket.thirdSlotPicks.filter(Boolean).length +
      bracket.r32Picks.filter(Boolean).length +
      bracket.r16Picks.filter(Boolean).length +
      bracket.qfPicks.filter(Boolean).length +
      bracket.sfPicks.filter(Boolean).length +
      (bracket.finalPick ? 1 : 0) +
      (bracket.thirdPick ? 1 : 0)
    return Math.round((filled / total) * 100)
  }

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
            onClick={() => navigate('/predict')}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-semibold text-white/50 hover:text-white transition-colors"
          >
            <Zap className="w-3.5 h-3.5" />
            Match-by-Match
          </motion.button>
          <button className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-semibold bg-yellow-400 text-black">
            <Trophy className="w-3.5 h-3.5" />
            Bracket
          </button>
        </motion.div>

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
          className="flex items-start justify-between gap-4 mb-2 flex-wrap"
        >
          <div>
            <h1 className="font-display text-4xl text-white">Bracket Prediction</h1>
            <p className="text-white/40 text-sm mt-1">
              Pick group winners, finalists, and the champion before the tournament.
            </p>
          </div>
          {isLocked && (
            <div className="flex items-center gap-1.5 text-white/30 text-sm">
              <Lock className="w-4 h-4" />
              Locked
            </div>
          )}
        </motion.div>

        {/* Progress bar */}
        <div className="h-1.5 bg-white/10 rounded-full mb-8 overflow-hidden">
          <div
            className="h-full bg-yellow-400 rounded-full transition-all duration-500"
            style={{ width: `${completionPct()}%` }}
          />
        </div>

        {/* Score banner */}
        {bracketPointsAwarded != null && (
          <div className="mb-6 rounded-xl border border-yellow-400/30 bg-yellow-400/10 px-4 py-3 flex items-center justify-between">
            <span className="text-white/60 text-sm">Bracket score</span>
            <span className="text-yellow-400 font-black text-xl tabular-nums">+{bracketPointsAwarded} pts</span>
          </div>
        )}

        {/* Points legend */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-10 text-xs">
          {[
            { label: 'Group winner', pts: BRACKET_POINTS.groupWinner },
            { label: 'Runner-up', pts: BRACKET_POINTS.groupRunnerUp },
            { label: 'Champion', pts: BRACKET_POINTS.champion },
            { label: 'Finalist', pts: BRACKET_POINTS.sfAdvance },
          ].map(item => (
            <div key={item.label} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-center">
              <div className="text-yellow-400 font-black">+{item.pts}</div>
              <div className="text-white/40">{item.label}</div>
            </div>
          ))}
        </div>

        {/* Rules links */}
        <div className="flex flex-wrap gap-3 mb-8 text-xs text-white/30">
          <a
            href="https://en.wikipedia.org/wiki/2026_FIFA_World_Cup_knockout_stage"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-yellow-400 transition-colors underline underline-offset-2"
          >
            Bracket structure ↗
          </a>
          <a
            href="https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-yellow-400 transition-colors underline underline-offset-2"
          >
            Official FIFA rules ↗
          </a>
          <a
            href="https://worldcuplocaltime.com/world-cup-2026-495-scenarios-round-of-32/"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-yellow-400 transition-colors underline underline-offset-2"
          >
            3rd-place scenarios ↗
          </a>
        </div>

        {/* Group stage picks */}
        <motion.section
          className="mb-10"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
        >
          <h2 className="text-sm font-bold text-white/60 uppercase tracking-wider mb-4">
            Group Stage — Pick Winner &amp; Runner-up
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {GROUPS.map(group => {
              const teams = teamsByGroup[group] ?? []
              const pick = bracket.groupPicks.find(p => p.group === group)!
              const actual = results?.groupWinners[group] ?? null
              return (
                <GroupPicker
                  key={group}
                  group={group}
                  teams={teams}
                  winner={pick.winner}
                  runnerUp={pick.runnerUp}
                  locked={isLocked || !bracketReady}
                  onPick={(role, team) => setGroupPick(group, role, team)}
                  actual={actual}
                />
              )
            })}
          </div>
        </motion.section>

        {/* R32 */}
        <StagePlaceholder label="Round of 32" unlockedWhen={groupStageComplete} requiredLabel="Complete all group stage picks first">
        <motion.section
          className="mb-10"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="flex items-center gap-3 mb-4">
            <h2 className="text-sm font-bold text-white/60 uppercase tracking-wider">Round of 32</h2>
            <span className="text-xs text-white/30">{bracket.r32Picks.filter(Boolean).length}/16</span>
          </div>
          <p className="text-white/30 text-xs mb-3">
            Slots marked "Pick 3rd" are filled by the 8 best 3rd-place teams — pick your predicted 3rd-place qualifier for each.
          </p>
          <div className="space-y-2">
            {r32Matchups.map((m, i) => {
              const usedThirdTeams = new Set(
                bracket.thirdSlotPicks.filter((t, j) => t && j !== i)
              )
              const availableThirdTeams = potentialThirdTeams.filter(t => !usedThirdTeams.has(t))
              return (
                <KoMatchupRow
                  key={i}
                  home={m.home}
                  away={m.away}
                  pick={m.pick}
                  locked={isLocked || !bracketReady}
                  isTbd={(!m.home && !m.homeIsThird) || (!m.away && !m.awayIsThird)}
                  homeIsThird={m.homeIsThird}
                  awayIsThird={m.awayIsThird}
                  thirdTeams={availableThirdTeams}
                  onPickThird={team => setThirdSlotPick(i, team)}
                  onPick={team => setKoPick('r32Picks', i, team)}
                  correctSet={results ? new Set(results.r16Qualifiers) : null}
                />
              )
            })}
          </div>
        </motion.section>
        </StagePlaceholder>

        {/* R16 */}
        <StagePlaceholder label="Round of 16" unlockedWhen={r32Complete} requiredLabel="Complete Round of 32 first">
          <motion.section
            className="mb-10"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center gap-3 mb-4">
              <h2 className="text-sm font-bold text-white/60 uppercase tracking-wider">Round of 16</h2>
              <span className="text-xs text-white/30">{bracket.r16Picks.filter(Boolean).length}/8</span>
            </div>
            <div className="space-y-2">
              {r16Matchups.map((m, i) => (
                <KoMatchupRow
                  key={i}
                  home={m.home}
                  away={m.away}
                  pick={m.pick}
                  locked={isLocked || !bracketReady}
                  isTbd={!m.home || !m.away}
                  onPick={team => setKoPick('r16Picks', i, team)}
                  correctSet={results ? new Set(results.qfQualifiers) : null}
                />
              ))}
            </div>
          </motion.section>
        </StagePlaceholder>

        {/* QF */}
        <StagePlaceholder label="Quarter-Finals" unlockedWhen={r16Complete} requiredLabel="Complete Round of 16 first">
          <motion.section
            className="mb-10"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center gap-3 mb-4">
              <h2 className="text-sm font-bold text-white/60 uppercase tracking-wider">Quarter-Finals</h2>
              <span className="text-xs text-white/30">{bracket.qfPicks.filter(Boolean).length}/4</span>
            </div>
            <div className="space-y-2">
              {qfMatchups.map((m, i) => (
                <KoMatchupRow
                  key={i}
                  home={m.home}
                  away={m.away}
                  pick={m.pick}
                  locked={isLocked || !bracketReady}
                  isTbd={!m.home || !m.away}
                  onPick={team => setKoPick('qfPicks', i, team)}
                  correctSet={results ? new Set(results.sfQualifiers) : null}
                />
              ))}
            </div>
          </motion.section>
        </StagePlaceholder>

        {/* SF */}
        <StagePlaceholder label="Semi-Finals" unlockedWhen={qfComplete} requiredLabel="Complete Quarter-Finals first">
          <motion.section
            className="mb-10"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center gap-3 mb-4">
              <h2 className="text-sm font-bold text-white/60 uppercase tracking-wider">Semi-Finals</h2>
              <span className="text-xs text-white/30">{bracket.sfPicks.filter(Boolean).length}/2</span>
            </div>
            <div className="space-y-2">
              {sfMatchups.map((m, i) => (
                <KoMatchupRow
                  key={i}
                  home={m.home}
                  away={m.away}
                  pick={m.pick}
                  locked={isLocked || !bracketReady}
                  isTbd={!m.home || !m.away}
                  onPick={team => setKoPick('sfPicks', i, team)}
                  correctSet={results ? new Set(results.finalists) : null}
                />
              ))}
            </div>
          </motion.section>
        </StagePlaceholder>

        {/* Champion + 3rd */}
        <StagePlaceholder label="Champion & Third Place" unlockedWhen={sfComplete} requiredLabel="Complete Semi-Finals first">
          <motion.section
            className="mb-10"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 className="text-sm font-bold text-white/60 uppercase tracking-wider mb-4">
              Champion &amp; Third Place
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-white/30 mb-2">🏆 Champion (+{BRACKET_POINTS.champion})</div>
                <div className="flex flex-col gap-2">
                  {bracket.sfPicks.filter(Boolean).map(team => (
                    <TeamChip
                      key={team}
                      team={team}
                      active={bracket.finalPick === team}
                      locked={isLocked || !bracketReady}
                      onClick={() => !isLocked && bracketReady && setBracket(b => ({ ...b, finalPick: team }))}
                      result={results?.champion != null
                        ? (results.champion === team ? 'correct' : bracket.finalPick === team ? 'wrong' : null)
                        : null}
                    />
                  ))}
                </div>
              </div>
              <div>
                <div className="text-xs text-white/30 mb-2">🥉 Third (+{BRACKET_POINTS.thirdPlace})</div>
                <div className="flex flex-col gap-2">
                  {bracket.qfPicks
                    .filter(t => t && !bracket.sfPicks.includes(t))
                    .map(team => (
                      <TeamChip
                        key={team}
                        team={team}
                        active={bracket.thirdPick === team}
                        locked={isLocked || !bracketReady}
                        onClick={() => !isLocked && bracketReady && setBracket(b => ({ ...b, thirdPick: team }))}
                        result={results?.thirdPlace != null
                          ? (results.thirdPlace === team ? 'correct' : bracket.thirdPick === team ? 'wrong' : null)
                          : null}
                      />
                    ))}
                </div>
              </div>
            </div>
          </motion.section>
        </StagePlaceholder>
      </div>

      {/* Floating save button */}
      {!isLocked && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.4 }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50"
        >
          <Button
            onClick={() => save()}
            disabled={isPending || !bracketReady}
            className="btn-gold flex items-center gap-2 px-6 py-2.5 rounded-full font-bold shadow-lg shadow-yellow-400/20"
          >
            <Save className="w-4 h-4" />
            {isPending ? 'Saving…' : 'Save Bracket'}
          </Button>
        </motion.div>
      )}
    </Layout>
  )
}

// ---- Stage gate ----
function StagePlaceholder({
  label, unlockedWhen, requiredLabel, children,
}: {
  label: string
  unlockedWhen: boolean
  requiredLabel: string
  children: React.ReactNode
}) {
  if (unlockedWhen) return <>{children}</>
  return (
    <div className="mb-10 rounded-xl border border-white/10 bg-white/3 px-5 py-6 flex items-center gap-3 opacity-40 select-none">
      <Lock className="w-4 h-4 text-white/30 flex-none" />
      <div>
        <div className="text-sm font-bold text-white/50">{label}</div>
        <div className="text-xs text-white/30 mt-0.5">{requiredLabel}</div>
      </div>
    </div>
  )
}

// ---- Sub-components ----

interface GroupPickerProps {
  group: string
  teams: string[]
  winner: string
  runnerUp: string
  locked: boolean
  onPick: (role: 'winner' | 'runnerUp', team: string) => void
  actual?: { winner: string; runnerUp: string } | null
}

function resultDot(pick: string, actual: string | undefined, known: boolean) {
  if (!pick || !known) return null
  return pick === actual
    ? <span className="text-green-400 text-[10px]">✓</span>
    : <span className="text-red-400 text-[10px]">✗</span>
}

function GroupPicker({ group, teams, winner, runnerUp, locked, onPick, actual }: GroupPickerProps) {
  const known = actual != null
  return (
    <div className="bg-white/5 border border-white/10 rounded-xl p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs text-white/40 font-bold uppercase">Group {group}</div>
        {known && (
          <div className="text-[10px] text-white/30 flex gap-2">
            {winner && <span className={winner === actual.winner ? 'text-green-400' : 'text-red-400'}>{winner === actual.winner ? '1st ✓' : '1st ✗'}</span>}
            {runnerUp && <span className={runnerUp === actual.runnerUp ? 'text-green-400' : 'text-red-400'}>{runnerUp === actual.runnerUp ? '2nd ✓' : '2nd ✗'}</span>}
          </div>
        )}
      </div>
      <div className="space-y-1.5">
        {teams.map(team => {
          const isWinner = winner === team
          const isRunner = runnerUp === team
          return (
            <div key={team} className="flex items-center gap-2">
              <TeamFlag team={team} size={20} className="w-6 h-4 rounded-sm" />
              <span className="flex-1 text-xs text-white/70 truncate">{team}</span>
              {known && actual.winner === team && <span className="text-[10px] text-yellow-400/60">actual 1st</span>}
              {known && actual.runnerUp === team && <span className="text-[10px] text-white/30">actual 2nd</span>}
              <button
                disabled={locked || isRunner}
                onClick={() => onPick('winner', isWinner ? '' : team)}
                className={`text-[10px] px-2 py-0.5 rounded font-bold transition-colors ${
                  isWinner
                    ? known
                      ? actual.winner === team ? 'bg-green-500 text-white' : 'bg-red-500/70 text-white'
                      : 'bg-yellow-400 text-black'
                    : 'bg-white/10 text-white/30 hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed'
                }`}
              >
                1st
              </button>
              <button
                disabled={locked || isWinner}
                onClick={() => onPick('runnerUp', isRunner ? '' : team)}
                className={`text-[10px] px-2 py-0.5 rounded font-bold transition-colors ${
                  isRunner
                    ? known
                      ? actual.runnerUp === team ? 'bg-green-500 text-white' : 'bg-red-500/70 text-white'
                      : 'bg-white/30 text-white'
                    : 'bg-white/10 text-white/30 hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed'
                }`}
              >
                2nd
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// suppress unused warning — used via JSX
void resultDot

function TeamChip({ team, active, locked, onClick, result }: {
  team: string
  active: boolean
  locked: boolean
  onClick: () => void
  result?: 'correct' | 'wrong' | null
}) {
  const colorClass = result === 'correct'
    ? 'bg-green-500/20 border-green-500/50 text-green-300'
    : result === 'wrong'
      ? 'bg-red-500/20 border-red-500/40 text-red-300'
      : active
        ? 'bg-yellow-400/20 border border-yellow-400/50 text-yellow-300'
        : 'bg-white/5 border border-white/10 text-white/50 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed'
  return (
    <button
      onClick={onClick}
      disabled={locked}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold transition-all border ${colorClass}`}
    >
      <TeamFlag team={team} size={20} className="w-5 h-4 rounded-sm" />
      {team}
      {result === 'correct' && <span className="ml-auto">✓</span>}
      {result === 'wrong' && <span className="ml-auto">✗</span>}
    </button>
  )
}

interface KoMatchupRowProps {
  home: string
  away: string
  pick: string
  locked: boolean
  isTbd: boolean
  onPick: (team: string) => void
  homeIsThird?: boolean
  awayIsThird?: boolean
  thirdTeams?: string[]
  onPickThird?: (team: string) => void
  /** Set of teams that actually advanced to the next round — used for correct/wrong display */
  correctSet?: Set<string> | null
}

function KoMatchupRow({ home, away, pick, locked, isTbd, onPick, homeIsThird, awayIsThird, thirdTeams, onPickThird, correctSet }: KoMatchupRowProps) {
  const [showPicker, setShowPicker] = useState(false)
  const disabled = locked || isTbd

  const pickResult = pick && correctSet
    ? correctSet.has(pick) ? 'correct' : 'wrong'
    : null

  const renderSide = (team: string, side: 'home' | 'away', isThird?: boolean) => {
    if (isThird && !team && onPickThird) {
      return (
        <button
          onClick={() => setShowPicker(v => !v)}
          disabled={locked}
          className="flex-1 flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-semibold transition-all text-white/40 hover:text-white hover:bg-white/10 border border-dashed border-white/20 disabled:opacity-30 disabled:cursor-not-allowed justify-center"
        >
          Pick 3rd {showPicker ? '▴' : '▾'}
        </button>
      )
    }
    const isRight = side === 'away'
    const isPicked = pick === team && !!team
    const sideResult = isPicked ? pickResult : null
    return (
      <button
        disabled={disabled || !team}
        onClick={() => team && onPick(team)}
        className={`flex-1 flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-semibold transition-all ${isRight ? 'justify-end text-right' : 'text-left'} ${
          sideResult === 'correct'
            ? 'bg-green-500/20 border border-green-500/40 text-green-300'
            : sideResult === 'wrong'
              ? 'bg-red-500/20 border border-red-500/30 text-red-300'
              : isPicked
                ? 'bg-yellow-400/20 border border-yellow-400/50 text-yellow-300'
                : 'text-white/60 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed'
        }`}
      >
        {!isRight && team ? <TeamFlag team={team} size={20} className="w-6 h-4 rounded-sm flex-none" /> : null}
        <span className="truncate">{team || 'TBD'}</span>
        {isRight && team ? <TeamFlag team={team} size={20} className="w-6 h-4 rounded-sm flex-none" /> : null}
      </button>
    )
  }

  return (
    <div>
      <div className={`flex items-center gap-2 rounded-xl border px-3 py-2 transition-colors ${
        isTbd ? 'border-white/5 bg-white/3 opacity-40' : 'border-white/10 bg-white/5'
      }`}>
        {renderSide(home, 'home', homeIsThird)}
        <span className="text-white/20 text-xs font-bold flex-none">vs</span>
        {renderSide(away, 'away', awayIsThird)}
        {pick && !pickResult && <span className="text-yellow-400/60 text-[10px] font-bold flex-none ml-1">✓</span>}
        {pickResult === 'correct' && <span className="text-green-400 text-[10px] font-bold flex-none ml-1">✓</span>}
        {pickResult === 'wrong' && <span className="text-red-400 text-[10px] font-bold flex-none ml-1">✗</span>}
      </div>
      {showPicker && thirdTeams && thirdTeams.length > 0 && (
        <div className="mt-1 p-2 bg-white/5 border border-white/10 rounded-xl flex flex-wrap gap-1.5">
          {thirdTeams.map(team => (
            <button
              key={team}
              onClick={() => {
                onPickThird!(team)
                setShowPicker(false)
              }}
              className="flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-semibold bg-white/10 text-white/70 hover:bg-white/20 hover:text-white transition-colors"
            >
              <TeamFlag team={team} size={20} className="w-4 h-3 rounded-sm" />
              {team}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
