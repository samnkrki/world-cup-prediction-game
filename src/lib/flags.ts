// Map team name → ISO 3166-1 alpha-2 country code (or subdivision code)
// Used to render flag emoji and flagcdn.com images
// Teams match openfootball/worldcup.json 2026 data exactly
const TEAM_TO_ISO: Record<string, string> = {
  // Group A
  Mexico: 'MX',
  'South Africa': 'ZA',
  'South Korea': 'KR',
  'Czech Republic': 'CZ',
  // Group B
  Canada: 'CA',
  Qatar: 'QA',
  Switzerland: 'CH',
  'Bosnia & Herzegovina': 'BA',
  // Group C
  Brazil: 'BR',
  Haiti: 'HT',
  Morocco: 'MA',
  Scotland: 'GB-SCT',
  // Group D
  Australia: 'AU',
  Paraguay: 'PY',
  Turkey: 'TR',
  USA: 'US',
  // Group E
  'Curaçao': 'CW',
  Ecuador: 'EC',
  Germany: 'DE',
  'Ivory Coast': 'CI',
  // Group F
  Japan: 'JP',
  Netherlands: 'NL',
  Sweden: 'SE',
  Tunisia: 'TN',
  // Group G
  Belgium: 'BE',
  Egypt: 'EG',
  Iran: 'IR',
  'New Zealand': 'NZ',
  // Group H
  'Cape Verde': 'CV',
  'Saudi Arabia': 'SA',
  Spain: 'ES',
  Uruguay: 'UY',
  // Group I
  France: 'FR',
  Iraq: 'IQ',
  Norway: 'NO',
  Senegal: 'SN',
  // Group J
  Algeria: 'DZ',
  Argentina: 'AR',
  Austria: 'AT',
  Jordan: 'JO',
  // Group K
  Colombia: 'CO',
  'DR Congo': 'CD',
  Portugal: 'PT',
  Uzbekistan: 'UZ',
  // Group L
  Croatia: 'HR',
  England: 'GB-ENG',
  Ghana: 'GH',
  Panama: 'PA',
}

export const WC_2026_GROUPS: { group: string; teams: string[] }[] = [
  { group: 'A', teams: ['Mexico', 'South Africa', 'South Korea', 'Czech Republic'] },
  { group: 'B', teams: ['Canada', 'Qatar', 'Switzerland', 'Bosnia & Herzegovina'] },
  { group: 'C', teams: ['Brazil', 'Haiti', 'Morocco', 'Scotland'] },
  { group: 'D', teams: ['Australia', 'Paraguay', 'Turkey', 'USA'] },
  { group: 'E', teams: ['Curaçao', 'Ecuador', 'Germany', 'Ivory Coast'] },
  { group: 'F', teams: ['Japan', 'Netherlands', 'Sweden', 'Tunisia'] },
  { group: 'G', teams: ['Belgium', 'Egypt', 'Iran', 'New Zealand'] },
  { group: 'H', teams: ['Cape Verde', 'Saudi Arabia', 'Spain', 'Uruguay'] },
  { group: 'I', teams: ['France', 'Iraq', 'Norway', 'Senegal'] },
  { group: 'J', teams: ['Algeria', 'Argentina', 'Austria', 'Jordan'] },
  { group: 'K', teams: ['Colombia', 'DR Congo', 'Portugal', 'Uzbekistan'] },
  { group: 'L', teams: ['Croatia', 'England', 'Ghana', 'Panama'] },
]

export function getIsoCode(teamName: string): string | null {
  return TEAM_TO_ISO[teamName] ?? null
}

// Returns flag emoji from ISO code
export function getFlagEmoji(isoCode: string): string {
  if (isoCode === 'GB-ENG') return '🏴󠁧󠁢󠁥󠁮󠁧󠁿'
  if (isoCode === 'GB-SCT') return '🏴󠁧󠁢󠁳󠁣󠁴󠁿'
  // Strip subdivision suffix (e.g. "GB-WLS" → "GB") for fallback emoji
  const base = isoCode.split('-')[0]
  const codePoints = [...base.toUpperCase()].map(
    char => 0x1f1e6 - 65 + char.charCodeAt(0)
  )
  return String.fromCodePoint(...codePoints)
}

export function getTeamFlag(teamName: string): string {
  const iso = getIsoCode(teamName)
  if (!iso) return '🏳️'
  return getFlagEmoji(iso)
}

/**
 * Returns a flagcdn.com image URL for a team name.
 * width: one of 20 | 40 | 80 | 160 (PNG widths supported by flagcdn.com)
 * Falls back to null if the team has no ISO mapping.
 */
export function getFlagUrl(teamName: string, width: 20 | 40 | 80 | 160 = 40): string | null {
  const iso = getIsoCode(teamName)
  // flagcdn.com image API does not support subdivision codes (e.g. gb-eng, gb-sct)
  if (!iso || iso.includes('-')) return null
  return `https://flagcdn.com/w${width}/${iso.toLowerCase()}.png`
}
