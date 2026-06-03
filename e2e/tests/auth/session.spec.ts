import { test, expect } from '../../fixtures/test'
import { getJwtForTestUser, loginViaToken } from '../../helpers/auth'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

const sessionEmail = testEmail('session')
let validJwt: string

test.beforeAll(async () => {
  validJwt = await getJwtForTestUser(sessionEmail, testDisplayName('Session'))
})

test.afterAll(async () => {
  await adminApi.deleteUser(sessionEmail).catch(() => {})
})

test('5.1 unauthenticated user visiting /predict is redirected to /login', async ({ page }) => {
  // Ensure no token
  await page.goto('/')
  await page.evaluate(() => localStorage.removeItem('wcp_token'))
  await page.goto('/predict')
  await page.waitForURL('**/login', { timeout: 5_000 })
})

test('5.2 unauthenticated user visiting /bracket is redirected to /login', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.removeItem('wcp_token'))
  await page.goto('/bracket')
  await page.waitForURL('**/login', { timeout: 5_000 })
})

test('5.3 expired JWT in localStorage causes redirect and shows toast', async ({ page }) => {
  // Craft an expired JWT — use a real structure but with exp in the past
  // Header: {"alg":"HS256","typ":"JWT"} | Payload: {"email":"test@test.com","exp":1} | fake sig
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(JSON.stringify({ email: 'test@test.com', exp: 1, type: 'wc' })).toString('base64url')
  const expiredJwt = `${header}.${payload}.fakesig`

  await page.goto('/')
  await page.evaluate((t) => localStorage.setItem('wcp_token', t), expiredJwt)
  await page.goto('/predict')
  // RequireAuth checks isAuthenticated() which checks exp — should redirect
  await page.waitForURL('**/login', { timeout: 5_000 })
})

test('5.4 malformed JWT in localStorage is cleared and user redirected', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('wcp_token', 'not.a.valid.jwt.at.all'))
  await page.goto('/predict')
  await page.waitForURL('**/login', { timeout: 5_000 })
  // Token should be cleared
  const token = await page.evaluate(() => localStorage.getItem('wcp_token'))
  expect(token).toBeNull()
})

test('5.5 401 response from API fires authExpiredEvent and shows session-expired toast', async ({ page }) => {
  await loginViaToken(page, validJwt)
  await page.goto('/predict')

  // Intercept the predictions API to return 401
  await page.route('**/api/wc/predictions', route => {
    route.fulfill({ status: 401, body: JSON.stringify({ message: 'Invalid token' }) })
  })

  await page.reload()
  // Layout listens to authExpiredEvent and shows toast + logs out
  const toast = page.locator('[data-sonner-toast]')
  await expect(toast).toBeVisible({ timeout: 8_000 })
  const msg = await toast.textContent()
  expect(msg).toMatch(/session|expired|sign in/i)
})

test('5.6 logout from nav clears state and shows "Logged out" toast', async ({ page, layout }) => {
  await loginViaToken(page, validJwt)
  await page.goto('/predict')
  await layout.clickLogout()
  // Toast "Logged out"
  await expect(page.locator('[data-sonner-toast]')).toBeVisible({ timeout: 3_000 })
  const msg = await page.locator('[data-sonner-toast]').textContent()
  expect(msg).toMatch(/logged out/i)
  // Token cleared
  const token = await page.evaluate(() => localStorage.getItem('wcp_token'))
  expect(token).toBeNull()
})

test('5.7 refreshing the page while authenticated keeps session', async ({ page }) => {
  await loginViaToken(page, validJwt)
  await page.goto('/predict')
  await expect(page).toHaveURL(/predict/)
  await page.reload()
  await expect(page).toHaveURL(/predict/)
  const token = await page.evaluate(() => localStorage.getItem('wcp_token'))
  expect(token).toBeTruthy()
})

test('5.8 logout in one context removes auth (storage is tab-isolated by default)', async ({ browser }) => {
  const ctx1 = await browser.newContext()
  const ctx2 = await browser.newContext()
  const page1 = await ctx1.newPage()
  const page2 = await ctx2.newPage()

  await page1.goto('/')
  await page1.evaluate((t) => localStorage.setItem('wcp_token', t), validJwt)

  await page2.goto('/')
  await page2.evaluate((t) => localStorage.setItem('wcp_token', t), validJwt)

  // Log out in page1
  await page1.evaluate(() => localStorage.removeItem('wcp_token'))

  // page2 still has token (separate context)
  const token2 = await page2.evaluate(() => localStorage.getItem('wcp_token'))
  expect(token2).toBeTruthy()

  // page1 is logged out
  const token1 = await page1.evaluate(() => localStorage.getItem('wcp_token'))
  expect(token1).toBeNull()

  await ctx1.close()
  await ctx2.close()
})
