import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { getFlagUrl, WC_2026_GROUPS } from '@/lib/flags'

const FLAG_LIST = WC_2026_GROUPS
  .flatMap(({ teams }) => teams.map(t => getFlagUrl(t, 40)))
  .filter((url): url is string => url !== null)

function seededRand(seed: number) {
  const x = Math.sin(seed + 1) * 10000
  return x - Math.floor(x)
}

export default function FloatingFlags() {
  const items = useMemo(() => {
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800
    return FLAG_LIST.map((url, i) => ({
      url,
      left: seededRand(i * 7) * 100,
      startY: seededRand(i * 13) * 120,
      size: 28 + seededRand(i * 3) * 24,
      duration: 20 + seededRand(i * 5) * 25,
      delay: -(seededRand(i * 11) * 40),
      xDrift: (seededRand(i * 17) - 0.5) * 120,
      opacity: 0.15 + seededRand(i * 19) * 0.15,
      yTarget: -vh * 0.7,
    }))
  }, [])

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden>
      {items.map(({ url, left, startY, size, duration, delay, xDrift, opacity, yTarget }, i) => (
        <motion.img
          key={i}
          src={url}
          alt=""
          className="absolute select-none rounded object-cover"
          style={{ left: `${left}%`, top: `${startY}%`, width: size, height: size * 0.75 }}
          initial={{ opacity: 0, y: 0, x: 0 }}
          animate={{
            opacity: [0, opacity, opacity, 0],
            y: [0, yTarget],
            x: [0, xDrift],
          }}
          transition={{
            duration,
            delay,
            repeat: Infinity,
            ease: 'linear',
            times: [0, 0.1, 0.85, 1],
          }}
        />
      ))}
    </div>
  )
}
