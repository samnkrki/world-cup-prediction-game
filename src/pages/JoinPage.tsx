import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { motion } from 'framer-motion'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import Layout from '@/components/Layout'
import { resolveInviteCode, requestPin } from '@/lib/api'
import { isAuthenticated, getEmail } from '@/lib/auth'

const containerVariants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.06,
    },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 },
}

export default function JoinPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const authed = isAuthenticated()
  const [form, setForm] = useState({
    inviteCode: params.get('inviteCode') ?? '',
    email: authed ? (getEmail() ?? '') : '',
    displayName: '',
  })

  const { mutate, isPending } = useMutation({
    mutationFn: async () => {
      const room = await resolveInviteCode(form.inviteCode)
      await requestPin(form.email, room.id)
      return room
    },
    onSuccess: (room) => {
      navigate(
        `/verify?roomId=${room.id}` +
        `&email=${encodeURIComponent(form.email)}` +
        `&inviteCode=${encodeURIComponent(room.inviteCode)}` +
        `&displayName=${encodeURIComponent(form.displayName)}`
      )
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  return (
    <Layout>
      <div className="min-h-[calc(100vh-56px)] flex items-center justify-center px-4 py-12">
        {/* atmospheric bg glow */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-125 h-125 bg-yellow-400/10 blur-[80px] rounded-full" />
        </div>
        <div className="w-full max-w-md">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
          >
            <motion.div variants={itemVariants} className="text-4xl mb-4 text-center">
              <motion.span
                animate={{ rotate: [0, -15, 15, 0, 0] }}
                transition={{ duration: 1.5, repeat: Infinity, repeatDelay: 3 }}
                style={{ display: 'inline-block' }}
              >
                🔑
              </motion.span>
            </motion.div>

            <motion.h1 variants={itemVariants} className="font-display text-5xl text-center text-white mb-1 tracking-wide">
              JOIN A ROOM
            </motion.h1>
            <motion.p variants={itemVariants} className="text-white/40 text-center text-xs mb-2 uppercase tracking-widest">
              Got an invite code? Enter it below.
            </motion.p>
            <motion.p variants={itemVariants} className="text-white/25 text-center text-xs mb-8">
              Returning member? Use your invite code + email to sign back in.
            </motion.p>

            <div className="card-gradient-border rounded-2xl p-6">
              <div className="space-y-4">
                <motion.div variants={itemVariants}>
                  <label className="text-xs text-white/60 mb-1 block">Invite code</label>
                  <Input
                    value={form.inviteCode}
                    onChange={set('inviteCode')}
                    placeholder="ABC123"
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30 font-mono tracking-widest uppercase"
                  />
                </motion.div>

                <motion.div variants={itemVariants}>
                  <label className="text-xs text-white/60 mb-1 block">Your display name <span className="text-white/25">(optional if returning)</span></label>
                  <Input
                    value={form.displayName}
                    onChange={set('displayName')}
                    placeholder="e.g. José"
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30"
                  />
                </motion.div>

                <motion.div variants={itemVariants}>
                  <label className="text-xs text-white/60 mb-1 block">Your email</label>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={set('email')}
                    readOnly={authed}
                    placeholder="you@example.com"
                    className={`bg-white/5 border-white/10 text-white placeholder:text-white/30 ${authed ? 'opacity-60 cursor-not-allowed' : ''}`}
                  />
                </motion.div>

                <motion.div variants={itemVariants} whileTap={{ scale: 0.95 }}>
                  <Button
                    onClick={() => mutate()}
                    disabled={isPending || !form.inviteCode || !form.email}
                    className="btn-gold w-full rounded-full disabled:opacity-60"
                  >
                    {isPending ? 'Sending PIN…' : 'Send my PIN →'}
                  </Button>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </Layout>
  )
}
