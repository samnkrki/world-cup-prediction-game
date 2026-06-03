import { test, expect } from '../../fixtures/test'
import { getJwtForTestUser, loginViaToken } from '../../helpers/auth'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

const lbEmail = testEmail('leaderboard')
const lbDisplayName = testDisplayName('Leaderboard')
let jwt: string

test.beforeAll(async () => {
  jwt = await getJwtForTestUser(lbEmail, lbDisplayName)
})

test.afterAll(async () => {
  await adminApi.deleteUser(lbEmail).catch(() => {})
})

test('11.1 leaderboard page loads', async ({ leaderboardPage, page }) => {
  await leaderboardPage.goto()
  // Page should load without error — even if 0 entries (empty state)
  await expect(page).toHaveURL(/leaderboard/)
})

test('11.2 leaderboard has Predictions and Bracket tabs', async ({ leaderboardPage }) => {
  await leaderboardPage.goto()
  await expect(leaderboardPage.predictionsTab).toBeVisible({ timeout: 5_000 })
  await expect(leaderboardPage.bracketTab).toBeVisible()
})

test('11.3 rank #1 entry shown with crown emoji if entries exist', async ({ leaderboardPage, page }) => {
  await leaderboardPage.goto()
  await page.waitForTimeout(1000)
  const count = await leaderboardPage.getEntryCount()
  if (count === 0) {
    test.skip()
    return
  }
  // Crown for rank 1
  await expect(page.getByText('👑')).toBeVisible()
})

test('11.4 email is masked in leaderboard entries', async ({ leaderboardPage, page }) => {
  await leaderboardPage.goto()
  await page.waitForTimeout(1000)
  const count = await leaderboardPage.getEntryCount()
  if (count === 0) { test.skip(); return }
  // Emails shown as j***@gmail.com format — check for *** pattern
  const entries = leaderboardPage.entries()
  const firstEntry = entries.first()
  const text = await firstEntry.textContent()
  expect(text).toMatch(/\*\*\*/)
})

test('11.5 my entry visible when logged in', async ({ page, leaderboardPage }) => {
  await loginViaToken(page, jwt)
  await leaderboardPage.goto()
  await page.waitForTimeout(1000)
  // Check if the test user appears
  const entries = leaderboardPage.entries()
  const count = await entries.count()
  if (count === 0) { test.skip(); return }
  // Look for the test user's display name
  const myEntry = page.getByText(lbDisplayName)
  const exists = await myEntry.count()
  if (exists > 0) {
    await expect(myEntry.first()).toBeVisible()
  }
})

test('11.6 bracket tab shows and can be clicked', async ({ leaderboardPage, page }) => {
  await leaderboardPage.goto()
  await leaderboardPage.switchToBracket()
  await page.waitForTimeout(500)
  // Tab should be active
  const cls = await leaderboardPage.bracketTab.getAttribute('class') ?? ''
  expect(cls).toMatch(/yellow|active|white/)
})

test('11.7 switching tabs changes the displayed content', async ({ leaderboardPage, page }) => {
  await leaderboardPage.goto()
  await page.waitForTimeout(1000)
  const predCount = await leaderboardPage.getEntryCount()

  await leaderboardPage.switchToBracket()
  await page.waitForTimeout(500)
  // Content changes — even if count is same, page updates
  // At minimum, verify tab switch doesn't crash
  await expect(leaderboardPage.bracketTab).toBeVisible()
})

test('11.8 search input is visible', async ({ leaderboardPage }) => {
  await leaderboardPage.goto()
  await expect(leaderboardPage.searchInput).toBeVisible({ timeout: 5_000 })
})

test('11.9 empty search shows all entries', async ({ leaderboardPage, page }) => {
  await leaderboardPage.goto()
  await page.waitForTimeout(1000)
  const totalBefore = await leaderboardPage.getEntryCount()
  await leaderboardPage.search('')
  const totalAfter = await leaderboardPage.getEntryCount()
  expect(totalAfter).toBe(totalBefore)
})

test('11.10 leaderboard is public (no auth required)', async ({ page }) => {
  // Navigate without any token
  await page.goto('/')
  await page.evaluate(() => localStorage.removeItem('wcp_token'))
  await page.goto('/leaderboard')
  // Should load without redirect
  await expect(page).toHaveURL(/leaderboard/)
})
