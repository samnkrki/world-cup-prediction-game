import { createHmac } from 'crypto'
import { expect, type Page } from '@playwright/test'

const API = process.env.E2E_API_URL!
const HMAC_SECRET = process.env.WC_HMAC_SECRET!

/**
 * Compute PIN deterministically — replicates auth.server.ts:generateWcPin
 * HMAC-SHA256(secret, email.toLowerCase()) → hex → parseInt(first 8 chars, 16) % 100000 → padStart(5,'0')
 */
export function computePin(email: string): string {
  const hmac = createHmac('sha256', HMAC_SECRET)
  hmac.update(email.toLowerCase())
  const hex = hmac.digest('hex')
  const num = parseInt(hex.slice(0, 8), 16) % 100000
  return num.toString().padStart(5, '0')
}

/**
 * Get JWT for a user via API only (no browser needed).
 * Creates user if new, returns token.
 */
export async function getJwtForTestUser(email: string, displayName?: string): Promise<string> {
  const pinRes = await fetch(`${API}/api/wc/auth/request-pin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, displayName }),
  })
  if (!pinRes.ok) {
    const body = await pinRes.text()
    throw new Error(`request-pin failed for ${email}: ${pinRes.status} ${body}`)
  }
  const pin = computePin(email)
  const res = await fetch(`${API}/api/wc/auth/verify-pin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, pin }),
  })
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`verify-pin failed for ${email}: ${res.status} ${body}`)
  }
  const { token } = await res.json()
  return token as string
}

/**
 * Inject JWT directly into localStorage (fast, skips UI).
 * Page must have been navigated at least once (need document context).
 */
export async function loginViaToken(page: Page, token: string): Promise<void> {
  await page.goto('/')
  await page.evaluate((t) => localStorage.setItem('wcp_token', t), token)
}

/**
 * Full login via UI. Lands on /predict after success.
 */
export async function loginViaUI(
  page: Page,
  email: string,
  opts: { displayName?: string } = {}
): Promise<void> {
  await page.goto('/login')
  await page.getByPlaceholder('your@email.com').fill(email)
  // Wait for check-email response
  await page.waitForFunction(
    () => document.body.innerText.includes('Welcome back') || document.querySelector('input[placeholder="Pick a username"]') !== null,
    { timeout: 5_000 }
  ).catch(() => {})

  if (opts.displayName) {
    await page.getByPlaceholder('Pick a username').fill(opts.displayName)
  }
  await expect(page.getByRole('button', { name: /Get PIN/i })).toBeEnabled({ timeout: 5_000 })
  await page.getByRole('button', { name: /Get PIN/i }).click()
  await page.waitForURL('**/verify')

  const pin = computePin(email)
  await fillPinInputs(page, pin)
  await page.waitForURL('**/predict')
}

/**
 * Fill the 5 numeric PIN inputs on /verify.
 * Auto-submits on 5th digit — no button click needed.
 */
export async function fillPinInputs(page: Page, pin: string): Promise<void> {
  const inputs = page.locator('input[inputmode="numeric"]')
  for (let i = 0; i < 5; i++) {
    await inputs.nth(i).fill(pin[i])
  }
}

export async function logout(page: Page): Promise<void> {
  await page.evaluate(() => localStorage.removeItem('wcp_token'))
}
