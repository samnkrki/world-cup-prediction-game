import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Mail, User } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import Layout from '@/components/Layout'
import { requestPin } from '@/lib/api'
import { toast } from 'sonner'

export default function LoginPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', displayName: '' })

  const { mutate, isPending } = useMutation({
    mutationFn: () => requestPin(form.email, form.displayName),
    onSuccess: () => {
      navigate('/verify', { state: { email: form.email, displayName: form.displayName } })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.email || !form.displayName) return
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
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                required
                className="pl-10 bg-white/10 border-white/20 text-white placeholder:text-white/30 focus:border-yellow-400/50"
              />
            </div>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 z-10" />
              <Input
                placeholder="Display name"
                value={form.displayName}
                onChange={e => setForm(f => ({ ...f, displayName: e.target.value }))}
                required
                maxLength={40}
                className="pl-10 bg-white/10 border-white/20 text-white placeholder:text-white/30 focus:border-yellow-400/50"
              />
            </div>
            <motion.div whileTap={{ scale: 0.97 }}>
              <Button
                type="submit"
                disabled={isPending || !form.email || !form.displayName}
                className="w-full btn-gold font-bold rounded-full"
              >
                {isPending ? 'Sending PIN…' : 'Get PIN →'}
              </Button>
            </motion.div>
          </form>
        </motion.div>
      </div>
    </Layout>
  )
}
