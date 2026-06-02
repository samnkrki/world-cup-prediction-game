import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { motion } from 'framer-motion'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import Layout from '@/components/Layout'
import { createRoom } from '@/lib/api'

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

export default function CreateRoomPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', displayName: '', email: '', isPublic: true })

  const { mutate, isPending } = useMutation({
    mutationFn: () => createRoom(form),
    onSuccess: ({ roomId }) => {
      navigate(`/verify?roomId=${roomId}&email=${encodeURIComponent(form.email)}`)
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(f => ({ ...f, [k]: k === 'isPublic' ? e.target.checked : e.target.value }))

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
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                style={{ display: 'inline-block' }}
              >
                🏟️
              </motion.span>
            </motion.div>

            <motion.h1 variants={itemVariants} className="font-display text-5xl text-center text-white mb-1 tracking-wide">
              CREATE A ROOM
            </motion.h1>
            <motion.p variants={itemVariants} className="text-white/40 text-center text-xs mb-8 uppercase tracking-widest">
              Set up your group · Invite friends
            </motion.p>

            <div className="card-gradient-border rounded-2xl p-6">
              <div className="space-y-4">
                <motion.div variants={itemVariants}>
                  <label className="text-xs text-white/60 mb-1 block">Room name</label>
                  <Input
                    value={form.name}
                    onChange={set('name')}
                    placeholder="Work Friends 2026"
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30"
                  />
                </motion.div>

                <motion.div variants={itemVariants}>
                  <label className="text-xs text-white/60 mb-1 block">Your display name</label>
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
                    placeholder="you@example.com"
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30"
                  />
                </motion.div>

                <motion.div variants={itemVariants} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isPublic"
                    checked={form.isPublic}
                    onChange={set('isPublic')}
                    className="accent-yellow-400"
                  />
                  <label htmlFor="isPublic" className="text-sm text-white/60">
                    Make room publicly searchable
                  </label>
                </motion.div>

                <motion.div variants={itemVariants} whileTap={{ scale: 0.95 }}>
                  <Button
                    onClick={() => mutate()}
                    disabled={isPending || !form.name || !form.email || !form.displayName}
                    className="btn-gold w-full rounded-full disabled:opacity-60"
                  >
                    {isPending ? 'Creating…' : 'Create Room →'}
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
