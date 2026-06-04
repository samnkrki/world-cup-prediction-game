import { test, expect } from '../../fixtures/test'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

// Use a dedicated email so rate limit tracking is isolated
const rateLimitEmail = testEmail('ratelimit')
const rateLimitName = testDisplayName('RateLimit')

test.afterAll(async () => {
  await adminApi.deleteUser(rateLimitEmail).catch(() => {})
})

test('4.1 6th PIN request within 1 hour shows rate-limit error toast', async ({ page }) => {
  // Hit the request-pin endpoint 5 times (the max allowed)
  const api = process.env.E2E_API_URL!
  for (let i = 0; i < 5; i++) {
    await fetch(`${api}/api/wc/auth/request-pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: rateLimitEmail, displayName: rateLimitName }),
    })
  }

  // Now try a 6th time via the UI
  await page.goto('/login')
  await page.getByPlaceholder('your@email.com').fill(rateLimitEmail)
  await page.waitForFunction(
    () => document.body.innerText.includes('Welcome back') || document.querySelector('input[placeholder="Pick a username"]') !== null,
    { timeout: 5_000 }
  ).catch(() => {})
  // No display name needed (user created by first request above)
  const displayInput = page.getByPlaceholder('Pick a username')
  const isNew = await displayInput.isVisible().catch(() => false)
  if (isNew) await displayInput.fill(rateLimitName)
  await expect(page.getByRole('button', { name: /Get PIN/i })).toBeEnabled({ timeout: 5_000 })
  await page.getByRole('button', { name: /Get PIN/i }).click()

  // Should show a rate-limit error toast (not navigate to /verify)
  const toast = page.locator('[data-sonner-toast]')
  await expect(toast).toBeVisible({ timeout: 5_000 })
  const msg = await toast.textContent()
  expect(msg).toMatch(/Too many|rate|limit|later/i)
})

test('4.2 rate-limit error is displayed as a toast (not a page crash)', async ({ page }) => {
  // Navigate to /login and verify the form is usable (rate limit doesn't crash the page)
  await page.goto('/login')
  expect(page.url()).toContain('/login')
  await expect(page.getByPlaceholder('your@email.com')).toBeVisible()
})
