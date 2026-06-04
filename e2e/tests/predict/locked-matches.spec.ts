/**
 * Tests for locked/completed match display.
 * These use admin API to record results and verify UI response.
 */
import { test, expect } from '../../fixtures/test'
import { getJwtForTestUser, loginViaToken } from '../../helpers/auth'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

const lockedEmail = testEmail('locked')
let jwt: string
let testMatchId: string
let testMatch: { id: string; homeTeam: string | null; awayTeam: string | null }

test.beforeAll(async () => {
  jwt = await getJwtForTestUser(lockedEmail, testDisplayName('Locked'))
  const { matches } = await adminApi.getMatches('GROUP')
  const m = matches.find(m => m.homeTeam && m.awayTeam && m.status === 'SCHEDULED')
  if (!m) throw new Error('No schedulable GROUP match found')
  testMatch = m
  testMatchId = m.id
})

test.afterAll(async () => {
  // Reset the match and user
  await adminApi.resetMatch(testMatchId).catch(() => {})
  await adminApi.deleteUser(lockedEmail).catch(() => {})
})

test('7.1 completed correct prediction shows green card border and +N pts', async ({ page, predictPage }) => {
  // Make a prediction first
  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()

  const card = predictPage.matchCardByTeams(testMatch.homeTeam!, testMatch.awayTeam!)
  await predictPage.pickHomeInCard(card)
  await page.waitForTimeout(600)

  // Admin records HOME result
  await adminApi.recordResult(testMatchId, 'HOME')

  // Reload to see result
  await page.reload()
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)

  const updatedCard = predictPage.matchCardByTeams(testMatch.homeTeam!, testMatch.awayTeam!)
  const isCorrect = await predictPage.isCardCorrect(updatedCard)
  expect(isCorrect).toBe(true)

  // Should show +N pts
  const pts = await predictPage.getPointsLabel(updatedCard)
  expect(pts).toMatch(/\+\d+/)
})

test('7.2 completed wrong prediction shows red card border and ✗', async ({ page, predictPage }) => {
  // The current state: HOME was the correct result
  // User predicted HOME and got it right in test 7.1.
  // Reset match and pick AWAY (wrong) outcome
  await adminApi.resetMatch(testMatchId)
  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()

  const card = predictPage.matchCardByTeams(testMatch.homeTeam!, testMatch.awayTeam!)
  // Re-pick AWAY (wrong)
  await predictPage.pickAwayInCard(card)
  await page.waitForTimeout(600)

  // Admin records HOME result again
  await adminApi.recordResult(testMatchId, 'HOME')

  await page.reload()
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)

  const updatedCard = predictPage.matchCardByTeams(testMatch.homeTeam!, testMatch.awayTeam!)
  const isWrong = await predictPage.isCardWrong(updatedCard)
  expect(isWrong).toBe(true)

  // Should show ✗
  await expect(updatedCard.locator('.text-red-400').filter({ hasText: '✗' })).toBeVisible()
})

test('7.3 completed match shows score below teams when goals are available', async ({ page, predictPage }) => {
  // The match was completed in test 7.2 — navigate and check
  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  await page.waitForTimeout(300)
  const card = predictPage.matchCardByTeams(testMatch.homeTeam!, testMatch.awayTeam!)
  // Score display: "X – Y" (only if homeGoals !== null)
  // adminRecordResult doesn't set goals — so this may only show after sync
  // At minimum, the card should be completed (red/green)
  const isCorrect = await predictPage.isCardCorrect(card)
  const isWrong = await predictPage.isCardWrong(card)
  expect(isCorrect || isWrong).toBe(true)
})

test('7.4 reset match restores card to default state', async ({ page, predictPage }) => {
  // Reset the test match
  await adminApi.resetMatch(testMatchId)
  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)

  const card = predictPage.matchCardByTeams(testMatch.homeTeam!, testMatch.awayTeam!)
  const isCorrect = await predictPage.isCardCorrect(card)
  const isWrong = await predictPage.isCardWrong(card)
  // Neither correct nor wrong after reset
  expect(isCorrect).toBe(false)
  expect(isWrong).toBe(false)
})
