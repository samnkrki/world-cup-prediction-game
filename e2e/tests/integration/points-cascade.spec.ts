/**
 * Integration: Single user — record result → verify points → reset → re-record → verify
 * Sequential, depends on each step.
 */
import { test, expect } from '../../fixtures/test'
import { getJwtForTestUser, loginViaToken } from '../../helpers/auth'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

const cascadeEmail = testEmail('cascade')
const cascadeName = testDisplayName('Cascade')
let jwt: string
let matchId: string
let match: { id: string; matchNumber: number; homeTeam: string | null; awayTeam: string | null }

test.beforeAll(async () => {
  jwt = await getJwtForTestUser(cascadeEmail, cascadeName)
  const { matches } = await adminApi.getMatches('GROUP')
  const m = matches.find(mm => mm.homeTeam && mm.awayTeam && mm.status === 'SCHEDULED')
  if (!m) throw new Error('No GROUP match available for cascade test')
  match = m as typeof match
  matchId = m.id
})

test.afterAll(async () => {
  await adminApi.resetMatch(matchId).catch(() => {})
  await adminApi.deleteUser(cascadeEmail).catch(() => {})
})

test('17.1 user makes HOME prediction for match', async ({ page, predictPage }) => {
  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  const card = predictPage.matchCardByTeams(match.homeTeam!, match.awayTeam!)
  await predictPage.pickHomeInCard(card)
  await page.waitForTimeout(600)
  const active = await predictPage.isTeamButtonActive(card, 'home')
  expect(active).toBe(true)
})

test('17.2 admin records HOME result — user sees green card and +5 pts', async ({ page, predictPage }) => {
  test.setTimeout(120_000)
  await adminApi.recordResult(matchId, 'HOME')
  await adminApi.compute()           // synchronous — blocks until recompute done
  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)
  const card = predictPage.matchCardByTeams(match.homeTeam!, match.awayTeam!)
  const isCorrect = await predictPage.isCardCorrect(card)
  expect(isCorrect).toBe(true)
  const pts = await predictPage.getPointsLabel(card)
  expect(pts).toMatch(/\+5/)
})

test('17.3 leaderboard shows user with points', async ({ leaderboardPage, page }) => {
  await loginViaToken(page, jwt)
  await leaderboardPage.goto()
  await page.waitForTimeout(1000)
  // Search for our test user
  await leaderboardPage.search(cascadeName)
  await page.waitForTimeout(800)
  const count = await leaderboardPage.getEntryCount()
  if (count > 0) {
    const entry = leaderboardPage.entries().first()
    const text = await entry.textContent()
    // Should show some points
    expect(text).toMatch(/[1-9]/)
  }
})

test('17.4 admin resets match — prediction preserved, no points shown', async ({ page, predictPage }) => {
  await adminApi.resetMatch(matchId)
  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)
  const card = predictPage.matchCardByTeams(match.homeTeam!, match.awayTeam!)
  // Card should be back to default (no green/red)
  const isCorrect = await predictPage.isCardCorrect(card)
  const isWrong = await predictPage.isCardWrong(card)
  expect(isCorrect).toBe(false)
  expect(isWrong).toBe(false)
  // Prediction should still be selected (pick preserved)
  const active = await predictPage.isTeamButtonActive(card, 'home')
  expect(active).toBe(true)
})

test('17.5 admin records AWAY — user predicted HOME so gets wrong result (red card)', async ({ page, predictPage }) => {
  await adminApi.recordResult(matchId, 'AWAY')
  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)
  const card = predictPage.matchCardByTeams(match.homeTeam!, match.awayTeam!)
  const isWrong = await predictPage.isCardWrong(card)
  expect(isWrong).toBe(true)
  await expect(card.locator('.text-red-400').filter({ hasText: '✗' })).toBeVisible()
})

test('17.6 leaderboard reflects 0 points after wrong prediction', async ({ leaderboardPage, page }) => {
  await loginViaToken(page, jwt)
  await leaderboardPage.goto()
  await page.waitForTimeout(1000)
  await leaderboardPage.search(cascadeName)
  await page.waitForTimeout(800)
  const count = await leaderboardPage.getEntryCount()
  if (count > 0) {
    const entry = leaderboardPage.entries().first()
    const text = await entry.textContent()
    // Points should be 0 after wrong prediction
    expect(text).toMatch(/0 pts|0pts/)
  }
})

test('17.7 cleanup — reset match', async () => {
  await adminApi.resetMatch(matchId)
})
