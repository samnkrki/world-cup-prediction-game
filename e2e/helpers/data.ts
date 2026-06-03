import { getJwtForTestUser } from './auth'

export const TEST_DOMAIN = 'e2e.test.invalid'

// Single timestamp shared for the whole run — ensures display names are unique per run
const RUN_ID = Date.now()

export function testEmail(label: string): string {
  return `${label}-${RUN_ID}@${TEST_DOMAIN}`
}

/** Display name unique per run — prevents cross-run display name conflicts */
export function testDisplayName(label: string): string {
  return `E2E ${label} ${RUN_ID.toString().slice(-5)}`
}

export interface TestUser {
  email: string
  displayName: string
  token: string
}

export async function createTestUser(label: string): Promise<TestUser> {
  const email = testEmail(label)
  const displayName = `E2E ${label}`
  const token = await getJwtForTestUser(email, displayName)
  return { email, displayName, token }
}
