const TOKEN_KEY = 'wcp_token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

interface TokenPayload {
  email: string
  exp: number
}

export function getTokenPayload(): TokenPayload | null {
  const token = getToken()
  if (!token) return null
  try {
    const payload = JSON.parse(atob(token.split('.')[1])) as TokenPayload
    if (payload.exp < Date.now() / 1000) {
      clearToken()
      return null
    }
    return payload
  } catch {
    clearToken()
    return null
  }
}

export function getEmail(): string | null {
  return getTokenPayload()?.email ?? null
}

export function isAuthenticated(): boolean {
  return getTokenPayload() !== null
}
