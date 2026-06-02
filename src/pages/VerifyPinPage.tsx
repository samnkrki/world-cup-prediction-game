import { useState, useRef } from 'react'
import { useNavigate, useLocation, Navigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import Layout from '@/components/Layout'
import { verifyPin, joinRoom } from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'

interface VerifyState {
  roomId: string
  email: string
  inviteCode: string
  displayName: string
}

export default function VerifyPinPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state ?? {}) as Partial<VerifyState>
  const roomId = state.roomId ?? ''
  const email = state.email ?? ''
  const inviteCode = state.inviteCode ?? ''
  const displayName = state.displayName ?? ''
  const { login } = useAuth()

  const [digits, setDigits] = useState(['', '', '', '', ''])
  const digitsRef = useRef(digits)
  const [shake, setShake] = useState(false)
  const refs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ]

  const { mutate, isPending } = useMutation({
    mutationFn: async (pin: string) => {
      const { token } = await verifyPin(email, roomId, pin)
      login(token)
      // Join room if coming from join flow (not create flow)
      if (inviteCode && displayName) {
        await joinRoom(roomId, inviteCode, displayName)
      }
    },
    onSuccess: () => {
      navigate(`/room/${roomId}`)
    },
    onError: (err: Error) => {
      toast.error(err.message)
      setDigits(['', '', '', '', ''])
      setShake(true)
      setTimeout(() => setShake(false), 600)
      refs[0].current?.focus()
    },
  })

  const handleChange = (i: number, val: string) => {
    if (!/^\d?$/.test(val)) return
    const next = [...digits]
    next[i] = val
    digitsRef.current = next
    setDigits(next)
    if (val && i < 4) refs[i + 1].current?.focus()
    if (val && i === 4) {
      const pin = [...next.slice(0, 4), val].join('')
      if (pin.length === 5) mutate(pin)
    }
  }

  const handleKeyDown = (i: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      refs[i - 1].current?.focus()
    }
  }

  const pin = digits.join('')
  const getCurrentPin = () => digitsRef.current.join('')

  if (!roomId || !email) return <Navigate to="/join" replace />

  return (
    <Layout>
      <div className="min-h-[calc(100vh-56px)] flex items-center justify-center px-4 py-12">
        {/* atmospheric bg glow */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-125 h-125 bg-yellow-400/5 blur-[100px] rounded-full" />
        </div>
        <div className="w-full max-w-md">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="text-4xl mb-4 text-center">
              <motion.span
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 2 }}
                style={{ display: 'inline-block' }}
              >
                📬
              </motion.span>
            </div>
            <h1 className="font-display text-5xl text-center text-white mb-1 tracking-wide">CHECK YOUR EMAIL</h1>
            <p className="text-white/40 text-center text-sm mb-10">
              We sent a 5-digit PIN to <span className="text-white/70">{email}</span>
            </p>

            <motion.div
              className="flex gap-3 justify-center mb-8"
              animate={shake ? { x: [-8, 8, -6, 6, 0] } : {}}
              transition={{ duration: 0.4 }}
            >
              {digits.map((d, i) => (
                <motion.div
                  key={i}
                  animate={d ? { scale: [1, 1.15, 1] } : {}}
                  transition={{ duration: 0.2 }}
                >
                  <input
                    ref={refs[i]}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={d}
                    onChange={e => handleChange(i, e.target.value)}
                    onKeyDown={e => handleKeyDown(i, e)}
                    className={`w-14 h-16 text-center text-3xl font-display bg-white/5 border rounded-xl text-white focus:outline-none transition-all ${
                      d
                        ? 'border-yellow-400 shadow-[0_0_16px_rgba(250,204,21,0.5)]'
                        : 'border-white/20 focus:border-yellow-400/60'
                    }`}
                    autoFocus={i === 0}
                  />
                </motion.div>
              ))}
            </motion.div>

            <motion.div whileTap={{ scale: 0.95 }}>
              <Button
                onClick={() => mutate(getCurrentPin())}
                disabled={isPending || pin.length < 5}
                className="btn-gold w-full rounded-full disabled:opacity-60"
              >
                {isPending ? 'Verifying…' : 'Verify PIN →'}
              </Button>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </Layout>
  )
}
