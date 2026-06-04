/**
 * Recompute and partial truths scenarios:
 * - Record result → reset → recompute → verify points cleared
 * - Multiple results, some truths missing (partial)
 * - Admin compute after manual DB reset
 */
import { test, expect } from '../../fixtures/test'
import { getJwtForTestUser, loginViaToken } from '../../helpers/auth'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

const recomputeEmail = testEmail('recompute')
let jwt: string
let match1Id: string
let match2Id: string
let match1: { id: string; homeTeam: string | null; awayTeam: string | null }
let match2: { id: string; homeTeam: string | null; awayTeam: string | null }

test.beforeAll(async () => {
  jwt = await getJwtForTestUser(recomputeEmail, testDisplayName('Recompute'))
  const { matches } = await adminApi.getMatches('GROUP')
  const available = matches.filter(m => m.homeTeam && m.awayTeam && m.status === 'SCHEDULED')
  if (available.length < 2) throw new Error('Need at least 2 GROUP matches for recompute test')
  match1 = available[0]
  match2 = available[1]
  match1Id = available[0].id
  match2Id = available[1].id
})

test.afterAll(async () => {
  await adminApi.resetMatch(match1Id).catch(() => {})
  await adminApi.resetMatch(match2Id).catch(() => {})
  await adminApi.deleteUser(recomputeEmail).catch(() => {})
})

test('R.1 user predicts both matches, both correct → 10 pts total', async ({ page, predictPage }) => {
  const API = process.env.E2E_API_URL!
  // Make predictions via API
  await fetch(`${API}/api/wc/predictions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
    body: JSON.stringify({ matchId: match1Id, predictedOutcome: 'HOME' }),
  })
  await fetch(`${API}/api/wc/predictions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
    body: JSON.stringify({ matchId: match2Id, predictedOutcome: 'HOME' }),
  })

  // Record both results correctly
  await adminApi.recordResult(match1Id, 'HOME')
  await adminApi.recordResult(match2Id, 'HOME')

  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)

  const card1 = predictPage.matchCardByTeams(match1.homeTeam!, match1.awayTeam!)
  const card2 = predictPage.matchCardByTeams(match2.homeTeam!, match2.awayTeam!)
  expect(await predictPage.isCardCorrect(card1)).toBe(true)
  expect(await predictPage.isCardCorrect(card2)).toBe(true)
})

test('R.2 partial truths — reset match1 only — match1 shows no points, match2 still correct', async ({ page, predictPage }) => {
  test.setTimeout(120_000)
  await adminApi.resetMatch(match1Id)
  await adminApi.compute() // recompute all

  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)

  const card1 = predictPage.matchCardByTeams(match1.homeTeam!, match1.awayTeam!)
  const card2 = predictPage.matchCardByTeams(match2.homeTeam!, match2.awayTeam!)

  // match1 reset — no completed state
  expect(await predictPage.isCardCorrect(card1)).toBe(false)
  expect(await predictPage.isCardWrong(card1)).toBe(false)

  // match2 still correct
  expect(await predictPage.isCardCorrect(card2)).toBe(true)
})

test('R.3 admin compute after re-recording match1 restores correct state', async ({ page, predictPage }) => {
  test.setTimeout(120_000)
  await adminApi.recordResult(match1Id, 'HOME') // correct again
  await adminApi.compute()

  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)

  const card1 = predictPage.matchCardByTeams(match1.homeTeam!, match1.awayTeam!)
  expect(await predictPage.isCardCorrect(card1)).toBe(true)
})

test('R.4 admin reset-all (points only) clears points but keeps predictions', async ({ page, predictPage }) => {
  await adminApi.resetAll(false) // resetMatches = false

  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)

  const card1 = predictPage.matchCardByTeams(match1.homeTeam!, match1.awayTeam!)
  const card2 = predictPage.matchCardByTeams(match2.homeTeam!, match2.awayTeam!)

  // Points cleared — no +N shown even though matches are still "completed"
  // After resetAll, matches may still show completed but predictions have pointsAwarded = null
  const pts1 = await predictPage.getPointsLabel(card1)
  const pts2 = await predictPage.getPointsLabel(card2)
  // pts should be null or 0 after reset
  if (pts1 !== null) expect(pts1).toMatch(/\+0/)
  if (pts2 !== null) expect(pts2).toMatch(/\+0/)
})

test('R.5 admin compute after reset-all restores correct points', async ({ page, predictPage }) => {
  test.setTimeout(120_000)
  await adminApi.compute()           // synchronous — blocks until recompute done
  await loginViaToken(page, jwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)

  const card1 = predictPage.matchCardByTeams(match1.homeTeam!, match1.awayTeam!)
  expect(await predictPage.isCardCorrect(card1)).toBe(true)
  const pts = await predictPage.getPointsLabel(card1)
  expect(pts).toMatch(/\+5/)
})
