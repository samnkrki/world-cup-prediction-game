import { getFlagUrl, getTeamFlag } from '@/lib/flags'

interface TeamFlagProps {
  team: string
  size?: 20 | 40 | 80 | 160
  className?: string
}

/**
 * Renders a flag image from flagcdn.com.
 * Falls back to emoji if no ISO mapping exists.
 */
export function TeamFlag({ team, size = 40, className = '' }: TeamFlagProps) {
  const url = getFlagUrl(team, size)
  if (!url) {
    return <span className={className}>{getTeamFlag(team)}</span>
  }
  return (
    <img
      src={url}
      alt={`${team} flag`}
      width={size}
      className={`inline-block object-cover rounded-sm ${className}`}
      style={{ aspectRatio: '4/3', height: 'auto' }}
      loading="lazy"
    />
  )
}
