import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Mail, User } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import Layout from '@/components/Layout'
import { checkEmail, requestPin } from '@/lib/api'
import { toast } from 'sonner'

function isValidEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
}

export default function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [checkedEmail, setCheckedEmail] = useState('')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Check if email is already registered — fires after user stops typing for 600ms
  const { data: emailCheck, isFetching: checkingEmail } = useQuery({
    queryKey: ['checkEmail', checkedEmail],
    queryFn: () => checkEmail(checkedEmail),
    enabled: isValidEmail(checkedEmail),
    staleTime: 30_000,
  })

  const isReturning = emailCheck?.exists === true
  const isNew = isValidEmail(checkedEmail) && emailCheck?.exists === false

  const handleEmailChange = (v: string) => {
    setEmail(v)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      if (isValidEmail(v)) setCheckedEmail(v)
      else setCheckedEmail('')
    }, 600)
  }

  const { mutate, isPending } = useMutation({
    mutationFn: () => requestPin(email, isNew ? displayName : undefined),
    onSuccess: () => {
      navigate('/verify', { state: { email } })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const canSubmit = isValidEmail(email) && !checkingEmail && emailCheck !== undefined
    && (isReturning || (isNew && displayName.trim().length > 0))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    mutate()
  }

  return (
    <Layout>
      <div className="max-w-sm mx-auto px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="text-center mb-8">
            <div className="text-4xl mb-3">⚽</div>
            <h1 className="font-display text-3xl text-white mb-2">Sign In</h1>
            <p className="text-white/40 text-sm">We'll send a PIN to your email</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 z-10" />
              <Input
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={e => handleEmailChange(e.target.value)}
                required
                className="pl-10 bg-white/10 border-white/20 text-white placeholder:text-white/30 focus:border-yellow-400/50"
              />
            </div>

            <AnimatePresence>
              {isReturning && (
                <motion.p
                  key="returning"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="text-sm text-yellow-400/80"
                >
                  Welcome back! We'll send you a PIN.
                </motion.p>
              )}
              {isNew && (
                <motion.div
                  key="displayName"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="relative"
                >
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 z-10" />
                  <Input
                    placeholder="Pick a username"
                    value={displayName}
                    onChange={e => setDisplayName(e.target.value)}
                    required
                    maxLength={40}
                    className="pl-10 bg-white/10 border-white/20 text-white placeholder:text-white/30 focus:border-yellow-400/50"
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <motion.div whileTap={{ scale: 0.97 }}>
              <Button
                type="submit"
                disabled={isPending || !canSubmit}
                className="w-full btn-gold font-bold rounded-full"
              >
                {isPending || checkingEmail ? 'Please wait…' : 'Get PIN →'}
              </Button>
            </motion.div>
          </form>
        </motion.div>
      </div>
    </Layout>
  )
}
