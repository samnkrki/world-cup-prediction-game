import * as dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import { dirname, resolve } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

dotenv.config({ path: resolve(__dirname, '.env.e2e') })

import { adminApi } from './helpers/admin'

export default async function globalTeardown() {
  console.log('[e2e teardown] Cleaning up e2e test users...')
  await adminApi.deleteTestUsers('e2e.test.invalid').catch(err => {
    console.warn('[e2e teardown] Cleanup error (non-fatal):', err)
  })
  console.log('[e2e teardown] Done')
}
