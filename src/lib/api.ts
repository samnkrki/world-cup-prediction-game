import { getToken, clearToken } from './auth'
import type { WcMatch, WcPrediction, LeaderboardEntry, WcOutcome } from '@/types'

const BASE: string = import.meta.env.VITE_API_URL
if (!BASE) throw new Error('VITE_API_URL is not set. Copy .env.example to .env and fill in the backend URL.')

// Fired when backend returns 401 — token expired or invalid
export const authExpiredEvent = new EventTarget()

async function request<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth, ...init } = options
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string>),
  }
  if (auth) {
    const token = getToken()
    if (token) headers['Authorization'] = `Bearer ${token}`
  }
  const res = await fetch(`${BASE}${path}`, { ...init, headers })
  if (!res.ok) {
    if (res.status === 401 && auth) {
      clearToken()
      authExpiredEvent.dispatchEvent(new Event('expired'))
    }
    const err = await res.json().catch(() => ({ message: res.statusText }))
    const error = new Error((err as { message?: string }).message ?? res.statusText) as Error & { status: number }
    error.status = res.status
    throw error
  }
  return res.json() as Promise<T>
}

// ---- Auth ----
export function requestPin(email: string, displayName: string) {
  return request('/api/wc/auth/request-pin', {
    method: 'POST',
    body: JSON.stringify({ email, displayName }),
  })
}

export function verifyPin(email: string, pin: string) {
  return request<{ token: string }>('/api/wc/auth/verify-pin', {
    method: 'POST',
    body: JSON.stringify({ email, pin }),
  })
}

// ---- Matches ----
export function getMatches(stage?: string) {
  const qs = stage ? `?stage=${stage}` : ''
  return request<{ matches: WcMatch[] }>(`/api/wc/matches${qs}`)
}

// ---- Predictions ----
export function getMyPredictions() {
  return request<{ predictions: WcPrediction[] }>('/api/wc/predictions', { auth: true })
}

export function upsertPrediction(matchId: string, predictedOutcome: WcOutcome) {
  return request<{ prediction: WcPrediction }>('/api/wc/predictions', {
    method: 'POST',
    auth: true,
    body: JSON.stringify({ matchId, predictedOutcome }),
  })
}

export function deletePrediction(matchId: string) {
  return request<{ ok: boolean }>('/api/wc/predictions', {
    method: 'DELETE',
    auth: true,
    body: JSON.stringify({ matchId }),
  })
}

// ---- Bracket mode ----
export function getMyBracket() {
  return request<{ bracket: import('@/types').BracketPick | null }>('/api/wc/bracket', {
    auth: true,
  })
}

export function saveBracket(body: Omit<import('@/types').BracketPick, 'id' | 'email' | 'submittedAt' | 'isLocked' | 'pointsAwarded'>) {
  return request<{ bracket: import('@/types').BracketPick }>('/api/wc/bracket', {
    method: 'POST',
    auth: true,
    body: JSON.stringify(body),
  })
}

// ---- Admin ----
function adminRequest<T>(path: string, options: RequestInit = {}, adminToken: string): Promise<T> {
  return request<T>(path, {
    ...options,
    headers: { Authorization: `Bearer ${adminToken}` },
  })
}

export function adminSeed(adminToken: string) {
  return adminRequest<{ upserted: number }>('/api/wc/admin/seed', { method: 'POST' }, adminToken)
}

export function adminRecordResult(
  matchId: string,
  homeGoals: number,
  awayGoals: number,
  adminToken: string,
  outcomeOverride?: 'HOME' | 'AWAY'
) {
  return adminRequest<{ updatedPredictions: number }>(
    `/api/wc/matches/${matchId}/result`,
    { method: 'POST', body: JSON.stringify({ homeGoals, awayGoals, ...(outcomeOverride && { outcomeOverride }) }) },
    adminToken
  )
}

export function adminUpdateMatch(
  matchId: string,
  data: { homeTeam?: string; awayTeam?: string; kickoffTime?: string },
  adminToken: string
) {
  return adminRequest<{ match: WcMatch }>(
    `/api/wc/matches/${matchId}`,
    { method: 'PATCH', body: JSON.stringify(data) },
    adminToken
  )
}

export function adminGetUsers(adminToken: string, page = 1, search = '') {
  const qs = new URLSearchParams({ page: String(page), ...(search && { search }) })
  return adminRequest<{
    users: Array<{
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
    }>
    hasMore: boolean
    total: number
  }>(`/api/wc/admin/users?${qs}`, {}, adminToken)
}

export function adminGetRooms(adminToken: string, page = 1) {
  return adminRequest<{
    rooms: Array<unknown>
    hasMore: boolean
  }>(`/api/wc/admin/rooms?page=${page}`, {}, adminToken)
}

export function adminSyncResults(adminToken: string) {
  return adminRequest<{ synced: number; skipped: number; errors: string[]; fromCache: boolean }>(
    '/api/wc/admin/sync-results',
    { method: 'POST' },
    adminToken
  )
}

export function adminSyncLive(adminToken: string) {
  return adminRequest<{ updated: number; skipped: number; errors: string[]; liveCount: number; fromCacheLive: boolean; fromCacheToday: boolean }>(
    '/api/wc/admin/sync-live',
    { method: 'POST' },
    adminToken
  )
}

export function adminScoreBrackets(adminToken: string) {
  return adminRequest<{ scored: number }>(
    '/api/wc/admin/bracket-score',
    { method: 'POST' },
    adminToken
  )
}

export function adminReset(adminToken: string, resetMatches = false) {
  return adminRequest<{
    usersReset: number
    predictionsReset: number
    bracketsReset: number
    matchesReset: number
  }>(
    '/api/wc/admin/reset',
    { method: 'POST', body: JSON.stringify({ resetMatches }) },
    adminToken
  )
}

export function adminCompute(adminToken: string) {
  return adminRequest<{ updatedPredictions: number; scoredBrackets: number }>(
    '/api/wc/admin/compute',
    { method: 'POST' },
    adminToken
  )
}

// ---- Global leaderboard ----
export function getGlobalLeaderboard(page = 1, search = '') {
  const qs = new URLSearchParams({ page: String(page), ...(search && { search }) })
  return request<{ entries: LeaderboardEntry[]; hasMore: boolean }>(
    `/api/wc/leaderboard?${qs}`
  )
}
