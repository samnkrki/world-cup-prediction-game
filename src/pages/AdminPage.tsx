import { useState } from 'react'
import { useDebounce } from '@/hooks/useDebounce'
import { useQuery, useMutation } from '@tanstack/react-query'
import { ShieldCheck, RefreshCw, Trophy, Zap, CheckCircle, AlertCircle, ChevronDown, ChevronUp, Users, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import {
  getMatches,
  adminSeed,
  adminRecordResult,
  adminUpdateMatch,
  adminScoreBrackets,
  adminSyncResults,
  adminSyncLive,
  adminGetRooms,
  adminGetUsers,
  adminReset,
  adminCompute,
} from '@/lib/api'
import { TeamFlag } from '@/components/ui/TeamFlag'
import type { WcMatch } from '@/types'
import { STAGE_LABEL } from '@/types'

const ADMIN_TOKEN_KEY = 'wcp_admin_token'

function getAdminToken() {
  return sessionStorage.getItem(ADMIN_TOKEN_KEY) ?? ''
}

// ---- Token gate ----
function TokenGate({ onAuth }: { onAuth: (t: string) => void }) {
  const [val, setVal] = useState('')
  return (
    <div className="min-h-screen bg-[#0a0f1e] flex items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-4 animate-in fade-in-0 slide-in-from-bottom-4 duration-300">
        <div className="flex items-center gap-2 mb-6">
          <ShieldCheck className="w-6 h-6 text-yellow-400" />
          <span className="text-white font-bold text-lg">Admin Access</span>
        </div>
        <Input
          type="password"
          placeholder="Admin token"
          value={val}
          onChange={e => setVal(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && val && onAuth(val)}
          className="bg-white/5 border-white/20 text-white placeholder:text-white/30"
        />
        <Button
          className="w-full bg-yellow-400 text-black hover:bg-yellow-300 font-bold"
          disabled={!val}
          onClick={() => onAuth(val)}
        >
          Enter
        </Button>
      </div>
    </div>
  )
}

// ---- Room row ----
type RoomData = {
  id: string
  name: string
  inviteCode: string
  createdBy: string
  isPublic: boolean
  verified: boolean
  memberCount: number
  createdAt: string
  memberships: Array<{ email: string; displayName: string; totalPoints: number; joinedAt: string }>
}

function RoomRow({ room }: { room: RoomData }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <div className="rounded-xl border border-white/10 bg-white/5">
      <button
        className="w-full flex items-center gap-3 px-4 py-3 text-left"
        onClick={() => setExpanded(x => !x)}
      >
        <span className="flex-1 font-semibold text-white text-sm">{room.name}</span>
        <span className="font-mono text-white/40 text-xs">{room.inviteCode}</span>
        <span className={`text-xs px-2 py-0.5 rounded-full ${room.verified ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
          {room.verified ? 'verified' : 'unverified'}
        </span>
        <span className="text-white/40 text-xs flex items-center gap-1">
          <Users className="w-3 h-3" />{room.memberCount}
        </span>
        {expanded ? <ChevronUp className="w-4 h-4 text-white/30 shrink-0" /> : <ChevronDown className="w-4 h-4 text-white/30 shrink-0" />}
      </button>

      {expanded && (
        <div className="px-4 pb-4 border-t border-white/10 pt-3 animate-in fade-in-0 duration-150">
          <p className="text-white/30 text-xs mb-3">Created by {room.createdBy} · {new Date(room.createdAt).toLocaleDateString()}</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-white/30 text-xs uppercase tracking-wide">
                <th className="text-left pb-2">Display name</th>
                <th className="text-left pb-2">Email</th>
                <th className="text-right pb-2">Points</th>
                <th className="text-right pb-2">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {room.memberships.map(m => (
                <tr key={m.email} className="text-white/70">
                  <td className="py-2 font-medium text-white">{m.displayName}</td>
                  <td className="py-2 text-white/40 text-xs">{m.email}</td>
                  <td className="py-2 text-right font-bold text-yellow-400 tabular-nums">{m.totalPoints}</td>
                  <td className="py-2 text-right text-white/30 text-xs">{new Date(m.joinedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ---- User row ----
type UserData = {
  email: string
  displayName: string
  totalPoints: number
  joinedAt: string
  predictions: Array<{
    id: string
    matchId: string
    homeTeam: string | null
    awayTeam: string | null
    stage: string
    kickoffTime: string
    status: string
    outcome: string | null
    predictedOutcome: string
    pointsAwarded: number | null
  }>
}

function UserRow({ user }: { user: UserData }) {
  const [expanded, setExpanded] = useState(false)
  const correct = user.predictions.filter(p => p.status === 'COMPLETED' && p.predictedOutcome === p.outcome).length
  const total = user.predictions.length
  const graded = user.predictions.filter(p => p.status === 'COMPLETED').length

  return (
    <div className="rounded-xl border border-white/10 bg-white/5">
      <button
        className="w-full flex items-center gap-3 px-4 py-3 text-left"
        onClick={() => setExpanded(x => !x)}
      >
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-white text-sm">{user.displayName}</div>
          <div className="text-white/30 text-xs">{user.email}</div>
        </div>
        <div className="text-xs text-white/40 hidden sm:block">
          Joined {new Date(user.joinedAt).toLocaleDateString()}
        </div>
        <div className="text-right">
          <div className="font-black text-yellow-400 text-sm tabular-nums">{user.totalPoints} pts</div>
          <div className="text-white/30 text-xs">{total} preds · {graded ? `${correct}/${graded} ✓` : 'none graded'}</div>
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-white/30 shrink-0" /> : <ChevronDown className="w-4 h-4 text-white/30 shrink-0" />}
      </button>

      {expanded && (
        <div className="px-4 pb-4 border-t border-white/10 pt-3 animate-in fade-in-0 duration-150">
          {user.predictions.length === 0 ? (
            <p className="text-white/30 text-xs">No predictions yet.</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-white/30 uppercase tracking-wide">
                  <th className="text-left pb-2">Match</th>
                  <th className="text-left pb-2">Stage</th>
                  <th className="text-center pb-2">Predicted</th>
                  <th className="text-center pb-2">Result</th>
                  <th className="text-right pb-2">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {user.predictions.map(p => {
                  const isCorrect = p.status === 'COMPLETED' && p.predictedOutcome === p.outcome
                  const isWrong = p.status === 'COMPLETED' && p.predictedOutcome !== p.outcome
                  return (
                    <tr key={p.id} className={isCorrect ? 'text-green-400' : isWrong ? 'text-red-400/70' : 'text-white/60'}>
                      <td className="py-1.5">{p.homeTeam ?? 'TBD'} vs {p.awayTeam ?? 'TBD'}</td>
                      <td className="py-1.5">{STAGE_LABEL[p.stage as keyof typeof STAGE_LABEL] ?? p.stage}</td>
                      <td className="py-1.5 text-center font-semibold">{p.predictedOutcome}</td>
                      <td className="py-1.5 text-center">{p.outcome ?? '–'}</td>
                      <td className="py-1.5 text-right font-bold tabular-nums">
                        {p.pointsAwarded != null ? `+${p.pointsAwarded}` : '–'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}

// ---- Match row ----
function MatchRow({ match, adminToken }: { match: WcMatch & { isLocked: boolean }; adminToken: string }) {
  const [expanded, setExpanded] = useState(false)
  const [home, setHome] = useState(String(match.homeGoals ?? ''))
  const [away, setAway] = useState(String(match.awayGoals ?? ''))
  const [winner, setWinner] = useState<'HOME' | 'AWAY' | ''>('')
  const [koHome, setKoHome] = useState(match.homeTeam ?? '')
  const [koAway, setKoAway] = useState(match.awayTeam ?? '')

  const isKnockout = match.stage !== 'GROUP'

  const resultMut = useMutation({
    mutationFn: () => adminRecordResult(match.id, Number(home), Number(away), adminToken, (isKnockout && winner) ? winner : undefined),
    onSuccess: d => toast.success(`Scored ${d.updatedPredictions} predictions`),
    onError: (e: Error) => toast.error(e.message),
  })

  const teamMut = useMutation({
    mutationFn: () => adminUpdateMatch(match.id, { homeTeam: koHome, awayTeam: koAway }, adminToken),
    onSuccess: () => toast.success('Teams updated'),
    onError: (e: Error) => toast.error(e.message),
  })

  const isCompleted = match.status === 'COMPLETED'
  const isKoTbd = !match.homeTeam || !match.awayTeam

  return (
    <div className={`rounded-xl border transition-colors ${isCompleted ? 'border-green-500/20 bg-green-500/5' : 'border-white/10 bg-white/5'}`}>
      <button
        className="w-full flex items-center gap-3 px-4 py-3 text-left"
        onClick={() => setExpanded(x => !x)}
      >
        <span className="text-white/30 text-xs font-mono w-6">#{match.matchNumber}</span>
        <span className="text-white/40 text-xs">{STAGE_LABEL[match.stage]}</span>
        {match.group && <span className="text-white/30 text-xs">Grp {match.group}</span>}
        <span className="flex-1 text-white text-sm font-medium">
          {match.homeTeam ? (
            <span className="inline-flex items-center gap-1.5"><TeamFlag team={match.homeTeam} size={20} /> {match.homeTeam}</span>
          ) : (
            <span className="text-white/30 italic">TBD</span>
          )}
          <span className="text-white/30 mx-2">vs</span>
          {match.awayTeam ? (
            <span className="inline-flex items-center gap-1.5"><TeamFlag team={match.awayTeam} size={20} /> {match.awayTeam}</span>
          ) : (
            <span className="text-white/30 italic">TBD</span>
          )}
        </span>
        {isCompleted ? (
          <span className="text-green-400 text-sm font-bold tabular-nums">
            {match.homeGoals}–{match.awayGoals}
            <CheckCircle className="inline w-3.5 h-3.5 ml-1 mb-0.5" />
          </span>
        ) : (
          <span className="text-white/20 text-xs">
            {new Date(match.kickoffTime).toLocaleDateString()}
          </span>
        )}
        {expanded ? <ChevronUp className="w-4 h-4 text-white/30 shrink-0" /> : <ChevronDown className="w-4 h-4 text-white/30 shrink-0" />}
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3 border-t border-white/10 pt-3 animate-in fade-in-0 duration-150">
          {/* Record result */}
          <div>
            <p className="text-white/40 text-xs mb-2 uppercase tracking-wide">Record result</p>
            <div className="flex items-center gap-2 flex-wrap">
              <Input
                type="number"
                min={0}
                value={home}
                onChange={e => setHome(e.target.value)}
                placeholder="Home"
                className="w-20 bg-white/5 border-white/20 text-white text-center"
              />
              <span className="text-white/30">–</span>
              <Input
                type="number"
                min={0}
                value={away}
                onChange={e => setAway(e.target.value)}
                placeholder="Away"
                className="w-20 bg-white/5 border-white/20 text-white text-center"
              />
              {isKnockout && (
                <div className="flex gap-1">
                  <span className="text-white/30 text-xs self-center">Winner:</span>
                  {(['HOME', 'AWAY', ''] as const).map(w => (
                    <button
                      key={w === '' ? 'none' : w}
                      onClick={() => setWinner(w)}
                      className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                        winner === w
                          ? 'bg-yellow-400 text-black'
                          : 'bg-white/10 text-white/50 hover:bg-white/20'
                      }`}
                    >
                      {w === '' ? 'Auto' : w === 'HOME' ? (match.homeTeam ?? 'Home') : (match.awayTeam ?? 'Away')}
                    </button>
                  ))}
                </div>
              )}
              <Button
                size="sm"
                className="bg-yellow-400 text-black hover:bg-yellow-300 font-bold"
                disabled={home === '' || away === '' || resultMut.isPending}
                onClick={() => resultMut.mutate()}
              >
                {resultMut.isPending ? 'Saving…' : 'Save'}
              </Button>
            </div>
            {isKnockout && (
              <p className="text-white/20 text-xs mt-1.5">
                For draws after extra time / penalties, set score and pick winner.
              </p>
            )}
          </div>

          {/* Update KO teams */}
          {(isKoTbd || match.stage !== 'GROUP') && (
            <div>
              <p className="text-white/40 text-xs mb-2 uppercase tracking-wide">Update teams</p>
              <div className="flex items-center gap-2 flex-wrap">
                <Input
                  value={koHome}
                  onChange={e => setKoHome(e.target.value)}
                  placeholder="Home team"
                  className="flex-1 min-w-32 bg-white/5 border-white/20 text-white"
                />
                <span className="text-white/30">vs</span>
                <Input
                  value={koAway}
                  onChange={e => setKoAway(e.target.value)}
                  placeholder="Away team"
                  className="flex-1 min-w-32 bg-white/5 border-white/20 text-white"
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="border-white/20 text-white/70 hover:bg-white/10"
                  disabled={!koHome || !koAway || teamMut.isPending}
                  onClick={() => teamMut.mutate()}
                >
                  {teamMut.isPending ? 'Saving…' : 'Update'}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ---- Main ----
export default function AdminPage() {
  const [token, setToken] = useState(() => getAdminToken())
  const [tab, setTab] = useState<'matches' | 'rooms' | 'users' | 'tools'>('matches')
  const [stageFilter, setStageFilter] = useState('')
  const [userSearch, setUserSearch] = useState('')
  const debouncedUserSearch = useDebounce(userSearch, 400)

  const handleAuth = (t: string) => {
    sessionStorage.setItem(ADMIN_TOKEN_KEY, t)
    setToken(t)
  }

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-matches'],
    queryFn: () => getMatches(),
    enabled: !!token,
  })

  const { data: roomsData, isLoading: roomsLoading } = useQuery({
    queryKey: ['admin-rooms'],
    queryFn: () => adminGetRooms(token),
    enabled: !!token && tab === 'rooms',
  })

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['admin-users', debouncedUserSearch],
    queryFn: () => adminGetUsers(token, 1, debouncedUserSearch),
    enabled: !!token && tab === 'users',
    staleTime: 10_000,
  })

  const seedMut = useMutation({
    mutationFn: () => adminSeed(token),
    onSuccess: d => {
      toast.success(`Seeded ${d.upserted} matches`)
      refetch()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const syncMut = useMutation({
    mutationFn: () => adminSyncResults(token),
    onSuccess: d => {
      const cacheNote = d.fromCache ? ' (cached)' : ''
      toast.success(`Synced ${d.synced} results, skipped ${d.skipped}${cacheNote}`)
      if (d.errors.length) toast.error(d.errors[0])
      refetch()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const syncLiveMut = useMutation({
    mutationFn: () => adminSyncLive(token),
    onSuccess: d => {
      const cacheNote = d.fromCacheLive ? ' (cached)' : ''
      toast.success(`Updated ${d.updated} matches, ${d.liveCount} live${cacheNote}`)
      if (d.errors.length) toast.error(d.errors[0])
      refetch()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const scoreMut = useMutation({
    mutationFn: () => adminScoreBrackets(token),
    onSuccess: d => toast.success(`Scored ${d.scored} brackets`),
    onError: (e: Error) => toast.error(e.message),
  })

  const resetMut = useMutation({
    mutationFn: (resetMatches: boolean) => adminReset(token, resetMatches),
    onSuccess: d => toast.success(`Reset: ${d.usersReset} users, ${d.predictionsReset} predictions, ${d.bracketsReset} brackets${d.matchesReset ? `, ${d.matchesReset} matches` : ''}`),
    onError: (e: Error) => toast.error(e.message),
  })

  const computeMut = useMutation({
    mutationFn: () => adminCompute(token),
    onSuccess: d => toast.success(`Computed: ${d.updatedPredictions} predictions, ${d.scoredBrackets} brackets`),
    onError: (e: Error) => toast.error(e.message),
  })

  if (!token) return <TokenGate onAuth={handleAuth} />

  const matches = (data?.matches ?? []) as (WcMatch & { isLocked: boolean })[]
  const stages = [...new Set(matches.map(m => m.stage))]
  const filtered = stageFilter ? matches.filter(m => m.stage === stageFilter) : matches
  const completed = matches.filter(m => m.status === 'COMPLETED').length

  return (
    <div className="min-h-screen bg-[#0a0f1e] text-white">
      {/* Nav */}
      <nav className="border-b border-white/10 bg-[#0a0f1e]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-yellow-400" />
            <span className="font-bold">WC Admin</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-white/30 text-xs">{completed}/{matches.length} completed</span>
            <button
              onClick={() => { sessionStorage.removeItem(ADMIN_TOKEN_KEY); setToken('') }}
              className="text-white/30 hover:text-white/60 text-xs transition-colors"
            >
              Log out
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Tabs */}
        <div className="flex gap-1 bg-white/5 border border-white/10 rounded-full p-1 mb-8 w-fit">
            {([
            { key: 'matches', icon: <Zap className="w-3.5 h-3.5" />, label: 'Matches' },
            { key: 'rooms',   icon: <Users className="w-3.5 h-3.5" />, label: 'Rooms' },
            { key: 'users',   icon: <Search className="w-3.5 h-3.5" />, label: 'Users' },
            { key: 'tools',   icon: <Trophy className="w-3.5 h-3.5" />, label: 'Tools' },
          ] as const).map(({ key, icon, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${
                tab === key ? 'bg-yellow-400 text-black' : 'text-white/50 hover:text-white'
              }`}
            >
              {icon}{label}
            </button>
          ))}
        </div>

        {tab === 'matches' && (
          <div>
            {/* Stage filter */}
            <div className="flex items-center gap-2 mb-6 flex-wrap">
              <button
                onClick={() => setStageFilter('')}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${!stageFilter ? 'bg-yellow-400 text-black' : 'bg-white/10 text-white/60 hover:bg-white/20'}`}
              >
                All
              </button>
              {stages.map(s => (
                <button
                  key={s}
                  onClick={() => setStageFilter(s)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${stageFilter === s ? 'bg-yellow-400 text-black' : 'bg-white/10 text-white/60 hover:bg-white/20'}`}
                >
                  {STAGE_LABEL[s]}
                </button>
              ))}
              <button
                onClick={() => refetch()}
                className="ml-auto text-white/30 hover:text-white/60 transition-colors"
                title="Refresh"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            {isLoading && <p className="text-white/30 animate-pulse">Loading matches…</p>}

            <div className="space-y-2">
              {filtered.map(m => (
                <MatchRow key={m.id} match={m} adminToken={token} />
              ))}
            </div>
          </div>
        )}

        {tab === 'rooms' && (
          <div>
            {roomsLoading && <p className="text-white/30 animate-pulse">Loading rooms…</p>}
            <div className="space-y-3">
              {(roomsData?.rooms ?? []).map((room, i) => (
                <RoomRow key={i} room={room as RoomData} />
              ))}
              {roomsData?.rooms?.length === 0 && (
                <p className="text-white/30 text-sm">Rooms have been removed — all players share a global leaderboard.</p>
              )}
            </div>
          </div>
        )}

        {tab === 'users' && (
          <div>
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
              <Input
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                placeholder="Search by name or email…"
                className="pl-9 bg-white/5 border-white/10 text-white placeholder:text-white/30 rounded-full"
              />
            </div>
            {usersLoading && <p className="text-white/30 animate-pulse">Loading users…</p>}
            {usersData && (
              <p className="text-white/30 text-xs mb-3">{usersData.total} total members</p>
            )}
            <div className="space-y-2">
              {(usersData?.users ?? []).map(user => (
                <UserRow key={user.email} user={user} />
              ))}
              {usersData?.users?.length === 0 && (
                <p className="text-white/30 text-sm">No users found.</p>
              )}
            </div>
          </div>
        )}

        {tab === 'tools' && (
          <div className="space-y-4 max-w-md">
            {/* Sync results */}
            <div className="rounded-xl border border-white/10 bg-white/5 p-5">
              <h3 className="font-bold text-white mb-1">Sync Results</h3>
              <p className="text-white/40 text-sm mb-4">
                Fetch finished matches from football-data.org and record results + cascade points.
                Requires <code className="text-white/60 text-xs">FOOTBALL_DATA_API_KEY</code>.
              </p>
              <Button
                className="bg-yellow-400 text-black hover:bg-yellow-300 font-bold"
                disabled={syncMut.isPending}
                onClick={() => syncMut.mutate()}
              >
                {syncMut.isPending ? (
                  <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Syncing…</>
                ) : (
                  <><RefreshCw className="w-4 h-4 mr-2" />Sync Now</>
                )}
              </Button>
              {syncMut.isSuccess && (
                <p className="text-green-400 text-sm mt-2 flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" />
                  {syncMut.data?.synced} synced · {syncMut.data?.skipped} skipped
                </p>
              )}
            </div>

            {/* Sync live */}
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-5">
              <h3 className="font-bold text-white mb-1">Sync Live</h3>
              <p className="text-white/40 text-sm mb-4">
                Update in-progress match scores and finalise any matches that just finished.
                Requires <code className="text-white/60 text-xs">FOOTBALL_DATA_API_KEY</code>.
              </p>
              <Button
                className="bg-emerald-500 text-white hover:bg-emerald-400 font-bold"
                disabled={syncLiveMut.isPending}
                onClick={() => syncLiveMut.mutate()}
              >
                {syncLiveMut.isPending ? (
                  <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Syncing…</>
                ) : (
                  <><RefreshCw className="w-4 h-4 mr-2" />Sync Live</>
                )}
              </Button>
              {syncLiveMut.isSuccess && (
                <p className="text-green-400 text-sm mt-2 flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" />
                  {syncLiveMut.data?.updated} updated · {syncLiveMut.data?.liveCount} live
                </p>
              )}
              {syncLiveMut.isError && (
                <p className="text-red-400 text-sm mt-2 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {(syncLiveMut.error as Error).message}
                </p>
              )}
            </div>

            {/* Seed */}
            <div className="rounded-xl border border-white/10 bg-white/5 p-5">
              <h3 className="font-bold text-white mb-1">Seed Matches</h3>
              <p className="text-white/40 text-sm mb-4">
                Fetch WC 2026 fixture data from openfootball and upsert all 104 matches.
              </p>
              <Button
                className="bg-yellow-400 text-black hover:bg-yellow-300 font-bold"
                disabled={seedMut.isPending}
                onClick={() => seedMut.mutate()}
              >
                {seedMut.isPending ? (
                  <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Seeding…</>
                ) : (
                  'Seed Matches'
                )}
              </Button>
              {seedMut.isSuccess && (
                <p className="text-green-400 text-sm mt-2 flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" />
                  Seeded {seedMut.data?.upserted} matches
                </p>
              )}
            </div>

            {/* Score brackets */}
            <div className="rounded-xl border border-white/10 bg-white/5 p-5">
              <h3 className="font-bold text-white mb-1">Score All Brackets</h3>
              <p className="text-white/40 text-sm mb-4">
                Run after tournament ends. Scores all unscored bracket picks and updates leaderboards.
              </p>
              <Button
                variant="outline"
                className="border-white/20 text-white hover:bg-white/10 font-semibold"
                disabled={scoreMut.isPending}
                onClick={() => scoreMut.mutate()}
              >
                {scoreMut.isPending ? (
                  <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Scoring…</>
                ) : (
                  'Score Brackets'
                )}
              </Button>
              {scoreMut.isSuccess && (
                <p className="text-green-400 text-sm mt-2 flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" />
                  Scored {scoreMut.data?.scored} brackets
                </p>
              )}
              {scoreMut.isError && (
                <p className="text-red-400 text-sm mt-2 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {(scoreMut.error as Error).message}
                </p>
              )}
            </div>

            {/* Reset + Compute */}
            <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-5">
              <h3 className="font-bold text-red-400 mb-1">Testing Tools</h3>
              <p className="text-white/40 text-sm mb-4">
                <strong className="text-white/60">Reset</strong> clears all points and scores.
                <strong className="text-white/60"> Compute</strong> re-scores everything from current match results.
              </p>
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant="outline"
                  className="border-red-500/40 text-red-400 hover:bg-red-500/10 font-semibold"
                  disabled={resetMut.isPending || computeMut.isPending}
                  onClick={() => resetMut.mutate(false)}
                >
                  {resetMut.isPending ? <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Resetting…</> : 'Reset Points'}
                </Button>
                <Button
                  variant="outline"
                  className="border-red-500/40 text-red-400 hover:bg-red-500/10 font-semibold"
                  disabled={resetMut.isPending || computeMut.isPending}
                  onClick={() => resetMut.mutate(true)}
                >
                  Reset + Matches
                </Button>
                <Button
                  variant="outline"
                  className="border-yellow-400/40 text-yellow-400 hover:bg-yellow-400/10 font-semibold"
                  disabled={computeMut.isPending || resetMut.isPending}
                  onClick={() => computeMut.mutate()}
                >
                  {computeMut.isPending ? <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Computing…</> : 'Compute All'}
                </Button>
              </div>
              {(resetMut.isSuccess || computeMut.isSuccess) && (
                <p className="text-green-400 text-sm mt-2 flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" />
                  Done
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
