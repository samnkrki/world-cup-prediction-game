import { getToken, clearToken } from './auth'
import type { WcMatch, WcPrediction, WcRoom, LeaderboardEntry, WcOutcome } from '@/types'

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
export function requestPin(email: string, roomId: string) {
  return request('/api/wc/auth/request-pin', {
    method: 'POST',
    body: JSON.stringify({ email, roomId }),
  })
}

export function verifyPin(email: string, roomId: string, pin: string) {
  return request<{ token: string }>('/api/wc/auth/verify-pin', {
    method: 'POST',
    body: JSON.stringify({ email, roomId, pin }),
  })
}

// ---- Rooms ----
export function searchRooms(q: string, page = 1) {
  return request<{ rooms: WcRoom[]; hasMore: boolean }>(
    `/api/wc/rooms?search=${encodeURIComponent(q)}&page=${page}`
  )
}

export function createRoom(body: {
  name: string
  email: string
  displayName: string
  isPublic: boolean
}) {
  return request<{ roomId: string; inviteCode: string }>('/api/wc/rooms', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function getRoom(roomId: string) {
  return request<WcRoom>(`/api/wc/rooms/${roomId}`)
}

export function resolveInviteCode(code: string) {
  return request<{ id: string; name: string; inviteCode: string; memberCount: number }>(
    `/api/wc/rooms/resolve?code=${encodeURIComponent(code)}`
  )
}

export function joinRoom(roomId: string, inviteCode: string, displayName: string) {
  return request<{ membership: unknown }>(`/api/wc/rooms/${roomId}/join`, {
    method: 'POST',
    auth: true,
    body: JSON.stringify({ inviteCode, displayName }),
  })
}

export function getMyRooms() {
  return request<{ rooms: Array<WcRoom & { totalPoints: number; joinedAt: string; createdBy: string }> }>(
    '/api/wc/rooms/mine',
    { auth: true }
  )
}

export function leaveRoom(roomId: string) {
  return request<{ ok: boolean }>(`/api/wc/rooms/${roomId}`, {
    method: 'DELETE',
    auth: true,
  })
}

export function deleteRoom(roomId: string) {
  return request<{ ok: boolean }>(`/api/wc/rooms/${roomId}?action=delete-room`, {
    method: 'DELETE',
    auth: true,
  })
}

export function regenerateInviteCode(roomId: string) {
  return request<{ inviteCode: string }>(`/api/wc/rooms/${roomId}?action=regenerate-code`, {
    method: 'PATCH',
    auth: true,
  })
}

export function removeMember(roomId: string, memberEmail: string) {
  return request<{ ok: boolean }>(`/api/wc/rooms/${roomId}/members/${encodeURIComponent(memberEmail)}`, {
    method: 'DELETE',
    auth: true,
  })
}

export function getRoomLeaderboard(roomId: string, page = 1) {
  return request<{ entries: LeaderboardEntry[]; hasMore: boolean }>(
    `/api/wc/rooms/${roomId}/leaderboard?page=${page}`,
    { auth: true }
  )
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
      rooms: Array<{ id: string; name: string }>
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
    rooms: Array<{
      id: string
      name: string
      inviteCode: string
      createdBy: string
      isPublic: boolean
      verified: boolean
      memberCount: number
      createdAt: string
      memberships: Array<{
        email: string
        displayName: string
        totalPoints: number
        joinedAt: string
      }>
    }>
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

// ---- Global leaderboard ----
export function getGlobalLeaderboard(page = 1, search = '') {
  const qs = new URLSearchParams({ page: String(page), ...(search && { search }) })
  return request<{ entries: LeaderboardEntry[]; hasMore: boolean }>(
    `/api/wc/leaderboard?${qs}`
  )
}
