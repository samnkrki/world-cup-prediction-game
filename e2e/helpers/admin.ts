const API = process.env.E2E_API_URL!
const ADMIN_TOKEN = process.env.E2E_ADMIN_TOKEN!

async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ADMIN_TOKEN}`,
      ...(init.headers ?? {}),
    },
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Admin API ${path}: ${res.status} ${body}`)
  }
  return res.json() as Promise<T>
}

export const adminApi = {
  seed: () =>
    adminFetch<{ upserted: number }>('/api/wc/admin/seed', { method: 'POST' }),

  getMatches: (stage?: string) =>
    adminFetch<{ matches: Array<{ id: string; matchNumber: number; stage: string; homeTeam: string | null; awayTeam: string | null; status: string; outcome: string | null }> }>(
      `/api/wc/matches${stage ? `?stage=${stage}` : ''}`
    ),

  recordResult: (matchId: string, outcome: 'HOME' | 'AWAY' | 'DRAW') =>
    adminFetch<{ updatedPredictions: number }>(`/api/wc/matches/${matchId}/result`, {
      method: 'POST',
      body: JSON.stringify({ outcome }),
    }),

  resetMatch: (matchId: string) =>
    adminFetch<{ updatedPredictions: number }>(`/api/wc/matches/${matchId}/reset`, {
      method: 'POST',
    }),

  updateMatch: (matchId: string, data: { homeTeam?: string; awayTeam?: string; kickoffTime?: string }) =>
    adminFetch(`/api/wc/matches/${matchId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  getUsers: (search = '') =>
    adminFetch<{ users: Array<{ email: string; displayName: string; totalPoints: number }>; nextCursor: string | null; total: number }>(
      `/api/wc/admin/users?search=${encodeURIComponent(search)}`
    ),

  deleteUser: (email: string) =>
    adminFetch<{ deleted: boolean }>(`/api/wc/admin/users/${encodeURIComponent(email)}`, {
      method: 'DELETE',
    }),

  resetAll: (resetMatches = false) =>
    adminFetch<{ usersReset: number; predictionsReset: number; bracketsReset: number; matchesReset: number }>(
      '/api/wc/admin/reset',
      { method: 'POST', body: JSON.stringify({ resetMatches }) }
    ),

  compute: () =>
    adminFetch<{ started: boolean }>('/api/wc/admin/compute', { method: 'POST' }),

  populateR32: () =>
    adminFetch('/api/wc/admin/populate-r32', { method: 'POST' }),

  populateKO: (stage: 'R16' | 'QF' | 'SF' | 'FINAL_THIRD') =>
    adminFetch('/api/wc/admin/populate-ko', {
      method: 'POST',
      body: JSON.stringify({ stage }),
    }),

  scoreBrackets: () =>
    adminFetch<{ scored: number }>('/api/wc/admin/bracket-score', { method: 'POST' }),

  syncResults: () =>
    adminFetch('/api/wc/admin/sync-results', { method: 'POST' }),

  syncLive: () =>
    adminFetch('/api/wc/admin/sync-live', { method: 'POST' }),

  /** Delete all users matching a domain suffix — paginate until exhausted */
  async deleteTestUsers(domain: string): Promise<void> {
    let cursor: string | undefined = undefined
    let deleted = 0
    do {
      const path = `/api/wc/admin/users?search=${encodeURIComponent(domain)}${cursor ? `&cursor=${cursor}` : ''}`
      const result = await adminFetch<{ users: Array<{ email: string }>; nextCursor: string | null }>(path)
      for (const u of result.users) {
        await this.deleteUser(u.email).catch(() => {/* already gone */})
        deleted++
      }
      cursor = result.nextCursor ?? undefined
    } while (cursor)
    if (deleted > 0) console.log(`[e2e cleanup] Deleted ${deleted} test users`)
  },
}
