import { useState, useCallback } from 'react'
import { getEmail, isAuthenticated, clearToken, setToken } from '@/lib/auth'

export function useAuth() {
  const [email, setEmail] = useState<string | null>(getEmail)
  const [authed, setAuthed] = useState(isAuthenticated)

  const login = useCallback((token: string) => {
    setToken(token)
    setEmail(getEmail())
    setAuthed(true)
  }, [])

  const logout = useCallback(() => {
    clearToken()
    setEmail(null)
    setAuthed(false)
  }, [])

  return { email, authed, login, logout }
}
