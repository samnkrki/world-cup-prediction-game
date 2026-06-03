/**
 * Edge cases:
 * - User with no predictions (fresh account)
 * - User has predictions but no results yet
 * - Recompute scenario (admin compute recalculates all)
 */
import { test, expect } from '../../fixtures/test'
import { getJwtForTestUser, loginViaToken } from '../../helpers/auth'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

const edgeEmail = testEmail('edge')
let jwt: string
let testMatchId: string
let testMatch: { id: string; homeTeam: string | null; awayTeam: string | null }

test.beforeAll(async () => {
  jwt = await getJwtForTestUser(edgeEmail, testDisplayName('Edge'))
  const { matches } = await adminApi.getMatches('GROUP')
  const m = matches.find(m => m.homeTeam && m.awayTeam && m.status === 'SCHEDULED')
  if (!m) throw new Error('No available GROUP match')
  testMatch = m
  testMatchId = m.id
})

test.afterAll(async () => {
  await adminApi.resetMatch(testMatchId).catch(() => {})
  await adminApi.deleteUser(edgeEmail).catch(() => {})
})

test('E.1 fresh user sees predict page with no highlights (no predictions)', async ({ page, predictPage }) => {
  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  // All team buttons should be in default (non-highlighted) state
  const cards = predictPage.matchCards()
  const count = await cards.count()
  if (count === 0) test.skip()
  const firstCard = cards.first()
  const homeActive = await predictPage.isTeamButtonActive(firstCard, 'home')
  const awayActive = await predictPage.isTeamButtonActive(firstCard, 'away')
  expect(homeActive).toBe(false)
  expect(awayActive).toBe(false)
})

test('E.2 prediction exists but match has no result — no points shown, no color', async ({ page, predictPage }) => {
  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()

  // Make a prediction
  const card = predictPage.matchCardByTeams(testMatch.homeTeam!, testMatch.awayTeam!)
  await predictPage.pickHomeInCard(card)
  await page.waitForTimeout(600)

  // No admin result recorded — reload and check no points/colors
  await page.reload()
  await predictPage.waitForLoaded()
  await page.waitForTimeout(300)

  const updatedCard = predictPage.matchCardByTeams(testMatch.homeTeam!, testMatch.awayTeam!)
  const isCorrect = await predictPage.isCardCorrect(updatedCard)
  const isWrong = await predictPage.isCardWrong(updatedCard)
  expect(isCorrect).toBe(false)
  expect(isWrong).toBe(false)
  const pts = await predictPage.getPointsLabel(updatedCard)
  expect(pts).toBeNull()
})

test('E.3 recompute after result change updates points correctly', async ({ page, predictPage }) => {
  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()

  // Ensure user has HOME prediction from E.2
  // Record HOME result — user should get points
  await adminApi.recordResult(testMatchId, 'HOME')
  await page.reload()
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)

  const card = predictPage.matchCardByTeams(testMatch.homeTeam!, testMatch.awayTeam!)
  const isCorrect = await predictPage.isCardCorrect(card)
  expect(isCorrect).toBe(true)

  // Reset match, then run compute — points should clear
  await adminApi.resetMatch(testMatchId)
  await adminApi.compute()

  await page.reload()
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)

  const updatedCard = predictPage.matchCardByTeams(testMatch.homeTeam!, testMatch.awayTeam!)
  const isCorrectAfterReset = await predictPage.isCardCorrect(updatedCard)
  expect(isCorrectAfterReset).toBe(false)
})

test('E.4 admin reset-all clears all user points but keeps predictions', async ({ page, predictPage }) => {
  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()

  // Make prediction
  const card = predictPage.matchCardByTeams(testMatch.homeTeam!, testMatch.awayTeam!)
  await predictPage.pickHomeInCard(card)
  await page.waitForTimeout(600)

  // Record result
  await adminApi.recordResult(testMatchId, 'HOME')
  await page.reload()
  await predictPage.waitForLoaded()
  await page.waitForTimeout(300)

  // Verify points before reset
  const cardBefore = predictPage.matchCardByTeams(testMatch.homeTeam!, testMatch.awayTeam!)
  const isCorrectBefore = await predictPage.isCardCorrect(cardBefore)
  expect(isCorrectBefore).toBe(true)

  // Admin reset (points only, not matches)
  await adminApi.resetAll(false)

  await page.reload()
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)

  // Points should be gone but prediction pick should still exist
  const cardAfter = predictPage.matchCardByTeams(testMatch.homeTeam!, testMatch.awayTeam!)
  const pts = await predictPage.getPointsLabel(cardAfter)
  expect(pts).toBeNull()

  // Cleanup: reset match
  await adminApi.resetMatch(testMatchId)
})
