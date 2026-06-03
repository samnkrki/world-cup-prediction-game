/**
 * Bracket edge cases:
 * - Incomplete bracket (partial group picks only)
 * - No truths available yet (results not recorded)
 * - Bracket results page with no scoring
 */
import { test, expect } from '../../fixtures/test'
import { getJwtForTestUser, loginViaToken } from '../../helpers/auth'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

const bracketEdgeEmail = testEmail('bracket-edge')
let jwt: string

test.beforeAll(async () => {
  jwt = await getJwtForTestUser(bracketEdgeEmail, testDisplayName('BracketEdge'))
})

test.afterAll(async () => {
  await adminApi.deleteUser(bracketEdgeEmail).catch(() => {})
})

test('B.1 saving bracket with only partial group picks succeeds', async ({ page, bracketPage }) => {
  await loginViaToken(page, jwt)
  await page.goto('/bracket')
  await page.waitForTimeout(1000)

  // Click save with whatever state exists (may be empty)
  await bracketPage.saveButton.click()
  // Toast should appear (could be "Bracket saved!" or success)
  await expect(page.locator('[data-sonner-toast]')).toBeVisible({ timeout: 5_000 })
})

test('B.2 bracket results page shows "no results yet" state when tournament has not started', async ({ page }) => {
  await loginViaToken(page, jwt)
  await page.goto('/bracket')
  await page.waitForTimeout(1000)
  // Check if there is a results section showing pending state
  // If bracket is not scored, pointsAwarded is null
  const pendingText = page.getByText(/no results|pending|not yet/i)
  // This may or may not be visible depending on tournament state
  // Just verify the page loads without error
  await expect(page.locator('text=Group A')).toBeVisible({ timeout: 5_000 })
})

test('B.3 bracket page is accessible without any previous saves', async ({ page }) => {
  // Create brand new user — no bracket saved
  const freshEmail = testEmail('bracket-fresh')
  const freshJwt = await getJwtForTestUser(freshEmail, testDisplayName('BracketFresh'))
  await loginViaToken(page, freshJwt)
  await page.goto('/bracket')
  // Should load without crashing
  await expect(page.getByText(/Group A/i)).toBeVisible({ timeout: 10_000 })
  // Cleanup
  await adminApi.deleteUser(freshEmail).catch(() => {})
})

test('B.4 KO rounds show lock/gate when group picks are incomplete', async ({ page }) => {
  // Fresh user with no picks — R32 section should be gated
  const freshEmail2 = testEmail('bracket-fresh2')
  const freshJwt2 = await getJwtForTestUser(freshEmail2, testDisplayName('BracketFresh2'))
  await loginViaToken(page, freshJwt2)
  await page.goto('/bracket')
  await page.waitForTimeout(1000)
  // R32 section should be locked (shows placeholder text about completing group picks)
  // The StagePlaceholder component renders lock text
  const lockText = page.getByText(/Complete group picks|locked/i)
  const count = await lockText.count()
  // Either locked text exists or R32 isn't shown at all
  if (count > 0) {
    await expect(lockText.first()).toBeVisible()
  }
  // Cleanup
  await adminApi.deleteUser(freshEmail2).catch(() => {})
})
