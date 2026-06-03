import * as dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import { dirname, resolve } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

dotenv.config({ path: resolve(__dirname, '.env.e2e') })

import { adminApi } from './helpers/admin'

export default async function globalSetup() {
  const api = process.env.E2E_API_URL
  if (!api) throw new Error('E2E_API_URL is not set in e2e/.env.e2e')
  if (!process.env.E2E_ADMIN_TOKEN) throw new Error('E2E_ADMIN_TOKEN is not set in e2e/.env.e2e')
  if (!process.env.WC_HMAC_SECRET) throw new Error('WC_HMAC_SECRET is not set in e2e/.env.e2e')

  // Verify backend is reachable
  try {
    const res = await fetch(`${api}/api/wc/matches`)
    if (!res.ok) throw new Error(`Backend responded ${res.status}`)
    const data = await res.json() as { matches: unknown[] }

    // Seed matches if empty
    if (data.matches.length === 0) {
      console.log('[e2e setup] No matches found — seeding...')
      await adminApi.seed()
      console.log('[e2e setup] Seeding complete')
    }
  } catch (err) {
    throw new Error(`Backend not reachable at ${api}. Make sure it's running.\n${err}`)
  }

  // Clean up any leftover e2e test users from a previous run
  console.log('[e2e setup] Cleaning up previous e2e test users...')
  await adminApi.deleteTestUsers('e2e.test.invalid')
  console.log('[e2e setup] Ready')
}
