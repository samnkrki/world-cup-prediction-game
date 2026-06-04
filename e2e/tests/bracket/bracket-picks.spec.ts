import { test, expect } from '../../fixtures/test'
import { getJwtForTestUser, loginViaToken } from '../../helpers/auth'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

const bracketEmail = testEmail('bracket-picks')
let jwt: string

test.beforeAll(async () => {
  jwt = await getJwtForTestUser(bracketEmail, testDisplayName('Bracket'))
})

test.afterAll(async () => {
  await adminApi.deleteUser(bracketEmail).catch(() => {})
})

test.beforeEach(async ({ page }) => {
  await loginViaToken(page, jwt)
  await page.goto('/bracket')
})

test('9.1 bracket page loads and shows group section', async ({ page }) => {
  await expect(page.getByText(/Group A/i)).toBeVisible({ timeout: 10_000 })
})

test('9.2 bracket tab button is highlighted on bracket page', async ({ page }) => {
  // The "Bracket" mode tab should be active (yellow)
  const bracketBtn = page.getByRole('button', { name: /Bracket/i }).first()
  const cls = await bracketBtn.getAttribute('class') ?? ''
  expect(cls).toContain('yellow-400')
})

test('9.3 unauthenticated user visiting /bracket redirects to /login', async ({ page }) => {
  await page.evaluate(() => localStorage.removeItem('wcp_token'))
  await page.goto('/bracket')
  await page.waitForURL('**/login', { timeout: 5_000 })
})

test('9.4 save bracket button visible after loading', async ({ bracketPage, page }) => {
  await page.waitForTimeout(1000) // let data load
  await expect(bracketPage.saveButton).toBeVisible({ timeout: 10_000 })
})

test('9.5 progress bar is visible', async ({ bracketPage }) => {
  await expect(bracketPage.progressBar).toBeVisible({ timeout: 10_000 })
})

test('9.6 match-by-match tab navigates to /predict', async ({ page }) => {
  const matchBtn = page.getByRole('button', { name: /Match-by-Match/i })
  await matchBtn.click()
  await page.waitForURL('**/predict', { timeout: 5_000 })
})
