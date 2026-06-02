import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface ConfirmInlineProps {
  message: string
  confirmLabel?: string
  confirmClass?: string
  onConfirm: () => void
  children: React.ReactNode
  disabled?: boolean
}

/**
 * Wraps a trigger element. On click, replaces it with an inline
 * "Cancel | Confirm" prompt. Resets on cancel or after confirm fires.
 */
export function ConfirmInline({
  message,
  confirmLabel = 'Confirm',
  confirmClass = 'text-red-400 hover:bg-red-400/10',
  onConfirm,
  children,
  disabled,
}: ConfirmInlineProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  if (!open) {
    return (
      <span
        onClick={(e) => {
          if (disabled) return
          e.stopPropagation()
          setOpen(true)
        }}
      >
        {children}
      </span>
    )
  }

  return (
    <AnimatePresence>
      <div ref={containerRef}>
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.92 }}
        transition={{ duration: 0.15 }}
        onClick={(e) => e.stopPropagation()}
        className="flex items-center gap-1.5 bg-[#0a0f1e] border border-white/20 rounded-lg px-2 py-1"
      >
        <span className="text-white/50 text-xs mr-1">{message}</span>
        <button
          className="text-xs font-semibold text-white/40 hover:text-white px-2 py-0.5 rounded transition-colors"
          onClick={() => setOpen(false)}
        >
          Cancel
        </button>
        <button
          className={`text-xs font-bold px-2 py-0.5 rounded transition-colors ${confirmClass}`}
          onClick={() => {
            setOpen(false)
            onConfirm()
          }}
        >
          {confirmLabel}
        </button>
      </motion.div>
      </div>
    </AnimatePresence>
  )
}
