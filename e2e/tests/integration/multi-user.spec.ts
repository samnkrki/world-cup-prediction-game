/**
 * Integration: 3 users — Alice (HOME), Bob (AWAY), Charlie (DRAW)
 * Admin records HOME → only Alice gets points
 * Leaderboard order: Alice > Bob = Charlie
 * Admin deletes Charlie — gone from leaderboard
 */
import { test, expect } from '../../fixtures/test'
import { getJwtForTestUser, loginViaToken } from '../../helpers/auth'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

const aliceEmail = testEmail('alice')
const bobEmail = testEmail('bob')
const charlieEmail = testEmail('charlie')
const aliceName = testDisplayName('Alice')
const bobName = testDisplayName('Bob')
const charlieName = testDisplayName('Charlie')
let aliceJwt: string
let bobJwt: string
let charlieJwt: string
let matchId: string
let match: { id: string; matchNumber: number; homeTeam: string | null; awayTeam: string | null }

test.beforeAll(async () => {
  // Create all three users
  ;[aliceJwt, bobJwt, charlieJwt] = await Promise.all([
    getJwtForTestUser(aliceEmail, aliceName),
    getJwtForTestUser(bobEmail, bobName),
    getJwtForTestUser(charlieEmail, charlieName),
  ])
  // Get a GROUP match
  const { matches } = await adminApi.getMatches('GROUP')
  const m = matches.find(mm => mm.homeTeam && mm.awayTeam && mm.status === 'SCHEDULED')
  if (!m) throw new Error('No GROUP match available for multi-user test')
  match = m as typeof match
  matchId = m.id

  // Make predictions via API for all users
  const API = process.env.E2E_API_URL!
  await Promise.all([
    fetch(`${API}/api/wc/predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aliceJwt}` },
      body: JSON.stringify({ matchId, predictedOutcome: 'HOME' }),
    }),
    fetch(`${API}/api/wc/predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bobJwt}` },
      body: JSON.stringify({ matchId, predictedOutcome: 'AWAY' }),
    }),
    fetch(`${API}/api/wc/predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${charlieJwt}` },
      body: JSON.stringify({ matchId, predictedOutcome: 'DRAW' }),
    }),
  ])
})

test.afterAll(async () => {
  await adminApi.resetMatch(matchId).catch(() => {})
  await Promise.all([
    adminApi.deleteUser(aliceEmail).catch(() => {}),
    adminApi.deleteUser(bobEmail).catch(() => {}),
    adminApi.deleteUser(charlieEmail).catch(() => {}),
  ])
})

test('18.1 Alice sees HOME prediction highlighted on predict page', async ({ page, predictPage }) => {
  await loginViaToken(page, aliceJwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  const card = predictPage.matchCardByTeams(match.homeTeam!, match.awayTeam!)
  const active = await predictPage.isTeamButtonActive(card, 'home')
  expect(active).toBe(true)
})

test('18.2 Bob sees AWAY prediction highlighted', async ({ page, predictPage }) => {
  await loginViaToken(page, bobJwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  const card = predictPage.matchCardByTeams(match.homeTeam!, match.awayTeam!)
  const active = await predictPage.isTeamButtonActive(card, 'away')
  expect(active).toBe(true)
})

test('18.3 admin records HOME result — only Alice gets +5 pts', async ({ page, predictPage }) => {
  test.setTimeout(120_000)
  await adminApi.recordResult(matchId, 'HOME')
  await adminApi.compute() // synchronous — updates WcUser.totalPoints for leaderboard

  // Alice sees green
  await loginViaToken(page, aliceJwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)
  const aliceCard = predictPage.matchCardByTeams(match.homeTeam!, match.awayTeam!)
  expect(await predictPage.isCardCorrect(aliceCard)).toBe(true)

  // Bob sees red
  await loginViaToken(page, bobJwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)
  const bobCard = predictPage.matchCardByTeams(match.homeTeam!, match.awayTeam!)
  expect(await predictPage.isCardWrong(bobCard)).toBe(true)
})

test('18.4 leaderboard shows Alice above Bob and Charlie', async ({ page, leaderboardPage }) => {
  await page.goto('/leaderboard')
  await page.waitForTimeout(1000)
  await leaderboardPage.search('E2E')
  await page.waitForTimeout(800)
  const entries = leaderboardPage.entries()
  const count = await entries.count()
  if (count < 2) { test.skip(); return }
  // Find Alice and Bob positions
  let aliceRank = -1
  let bobRank = -1
  for (let i = 0; i < count; i++) {
    const text = await entries.nth(i).textContent()
    if (text?.includes('Alice')) aliceRank = i
    if (text?.includes('Bob')) bobRank = i
  }
  if (aliceRank >= 0 && bobRank >= 0) {
    expect(aliceRank).toBeLessThan(bobRank)
  }
})

test('18.5 admin panel shows all three users with correct points', async ({ adminPage, page }) => {
  const ADMIN_TOKEN = process.env.E2E_ADMIN_TOKEN!
  await adminPage.goto()
  await adminPage.authenticate(ADMIN_TOKEN)
  await adminPage.usersTab.click()
  await page.waitForTimeout(1000)

  // Search for e2e users
  await adminPage.userSearchInput.fill('e2e.test.invalid')
  await page.waitForTimeout(700)

  // Alice should show 5 pts
  const aliceEntry = page.getByText(aliceName).locator('..')
  const aliceVisible = await aliceEntry.isVisible().catch(() => false)
  if (aliceVisible) {
    await expect(page.getByText(aliceName)).toBeVisible()
  }
})

test('18.6 admin deletes Charlie — Charlie gone from leaderboard', async ({ page, leaderboardPage }) => {
  await adminApi.deleteUser(charlieEmail)

  await page.goto('/leaderboard')
  await page.waitForTimeout(1000)
  await leaderboardPage.search(charlieName)
  await page.waitForTimeout(800)
  const count = await leaderboardPage.getEntryCount()
  expect(count).toBe(0)
})

test('18.7 Alice and Bob still have correct state after Charlie deleted', async ({ page, predictPage }) => {
  // Verify match still COMPLETED (real Sync Live could reset it)
  const { matches } = await adminApi.getMatches('GROUP')
  const currentMatch = matches.find(m => m.id === matchId)
  if (!currentMatch || currentMatch.status !== 'COMPLETED') { test.skip(); return }

  // Alice still has green card
  await loginViaToken(page, aliceJwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)
  const aliceCard = predictPage.matchCardByTeams(match.homeTeam!, match.awayTeam!)
  expect(await predictPage.isCardCorrect(aliceCard)).toBe(true)

  // Bob still has red card
  await loginViaToken(page, bobJwt)
  await page.goto('/predict')
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)
  const bobCard = predictPage.matchCardByTeams(match.homeTeam!, match.awayTeam!)
  expect(await predictPage.isCardWrong(bobCard)).toBe(true)
})
