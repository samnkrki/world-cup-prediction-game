import { useState, useEffect, useCallback } from 'react'
import { getEmail, isAuthenticated, clearToken, setToken } from '@/lib/auth'

// Module-level state — all useAuth() instances share this
let _authed = isAuthenticated()
let _email = getEmail()
const _listeners = new Set<() => void>()

function notify() {
  _listeners.forEach(fn => fn())
}

export function useAuth() {
  const [, rerender] = useState(0)

  useEffect(() => {
    const fn = () => rerender(n => n + 1)
    _listeners.add(fn)
    return () => { _listeners.delete(fn) }
  }, [])

  const login = useCallback((token: string) => {
    setToken(token)
    _authed = true
    _email = getEmail()
    notify()
  }, [])

  const logout = useCallback(() => {
    clearToken()
    _authed = false
    _email = null
    notify()
  }, [])

  return { email: _email, authed: _authed, login, logout }
}
