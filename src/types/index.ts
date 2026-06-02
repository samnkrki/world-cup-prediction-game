export type WcMatchStage = 'GROUP' | 'R32' | 'R16' | 'QF' | 'SF' | 'THIRD' | 'FINAL'
export type WcMatchStatus = 'SCHEDULED' | 'COMPLETED'
export type WcOutcome = 'HOME' | 'AWAY' | 'DRAW'

export interface WcMatch {
  id: string
  matchNumber: number
  stage: WcMatchStage
  homeTeam: string | null
  awayTeam: string | null
  kickoffTime: string // ISO
  venue: string
  group: string | null
  status: WcMatchStatus
  homeGoals: number | null
  awayGoals: number | null
  outcome: WcOutcome | null
  pointsValue: number
  isLocked: boolean // kickoffTime - 1hr < now
}

export interface WcPrediction {
  id: string
  matchId: string
  predictedOutcome: WcOutcome
  pointsAwarded: number | null
  isLocked: boolean
}

export interface WcRoom {
  id: string
  name: string
  inviteCode: string
  memberCount: number
  isPublic: boolean
  createdBy?: string
}

export interface LeaderboardEntry {
  rank: number
  displayName: string
  email: string // masked: j***@gmail.com
  totalPoints: number
  isMe?: boolean
}

export interface WcMembership {
  roomId: string
  email: string
  displayName: string
  totalPoints: number
}

export const POINTS_BY_STAGE: Record<WcMatchStage, number> = {
  GROUP: 5,
  R32: 8,
  R16: 10,
  QF: 15,
  SF: 20,
  THIRD: 20,
  FINAL: 30,
}

// ---- Bracket mode ----

export interface BracketPick {
  id: string
  email: string
  // Group stage: predicted group winner + runner-up per group
  groupPicks: GroupStagePick[]    // 12 groups × 2 picks = 24
  // Knockout picks: who advances at each round
  r32Picks: string[]              // 16 teams advancing from R32
  thirdSlotPicks: string[]        // manual picks for 8 "best 3rd" slots in R32
  r16Picks: string[]              // 8 teams advancing from R16
  qfPicks: string[]               // 4 teams advancing from QF
  sfPicks: string[]               // 2 teams advancing from SF (finalists)
  finalPick: string               // tournament winner
  thirdPick: string               // third place
  submittedAt: string
  isLocked: boolean               // locks when tournament starts
  pointsAwarded: number | null
}

export interface GroupStagePick {
  group: string   // "A" - "L"
  winner: string  // team name
  runnerUp: string
}

export const BRACKET_POINTS = {
  groupWinner: 3,       // correct group winner
  groupRunnerUp: 2,     // correct runner-up
  r32Advance: 3,        // correct R32 qualifier
  r16Advance: 5,        // correct R16 qualifier
  qfAdvance: 8,         // correct QF qualifier
  sfAdvance: 12,        // correct finalist
  thirdPlace: 10,       // correct 3rd place
  champion: 25,         // correct champion
} as const

export const STAGE_LABEL: Record<WcMatchStage, string> = {
  GROUP: 'Group Stage',
  R32: 'Round of 32',
  R16: 'Round of 16',
  QF: 'Quarter-Finals',
  SF: 'Semi-Finals',
  THIRD: 'Third Place',
  FINAL: 'Final',
}
