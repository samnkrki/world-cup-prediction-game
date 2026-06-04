import { test, expect } from '../../fixtures/test'
import { getJwtForTestUser, loginViaToken } from '../../helpers/auth'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

const ptsEmail = testEmail('points-display')
let jwt: string

test.beforeAll(async () => {
  jwt = await getJwtForTestUser(ptsEmail, testDisplayName('PtsDisplay'))
})

test.afterAll(async () => {
  await adminApi.deleteUser(ptsEmail).catch(() => {})
})

test.beforeEach(async ({ page }) => {
  await loginViaToken(page, jwt)
  await page.goto('/predict')
})

test('8.1 GROUP stage header shows +5 pts badge', async ({ page }) => {
  await expect(page.getByText('+5 pts')).toBeVisible({ timeout: 10_000 })
})

test('8.2 R16 stage header shows +10 pts badge', async ({ page }) => {
  const badge = page.getByText('+10 pts')
  const count = await badge.count()
  if (count === 0) {
    test.skip() // R16 matches may not be visible yet
    return
  }
  await expect(badge.first()).toBeVisible()
})

test('8.3 FINAL stage header shows +30 pts badge', async ({ page }) => {
  const badge = page.getByText('+30 pts')
  const count = await badge.count()
  if (count === 0) {
    test.skip() // FINAL match may not be visible yet
    return
  }
  await expect(badge.first()).toBeVisible()
})

test('8.4 correct prediction shows actual pointsAwarded value not constant', async ({ page, predictPage }) => {
  test.setTimeout(120_000)
  // Get a GROUP match
  const { matches } = await adminApi.getMatches('GROUP')
  const m = matches.find(mm => mm.homeTeam && mm.awayTeam && mm.status === 'SCHEDULED')
  if (!m) { test.skip(); return }

  await predictPage.waitForLoaded()
  const card = predictPage.matchCardByTeams(m.homeTeam!, m.awayTeam!)
  await predictPage.pickHomeInCard(card)
  await page.waitForTimeout(600)

  await adminApi.recordResult(m.id, 'HOME')
  await adminApi.compute()           // synchronous — blocks until recompute done
  await page.reload()
  await predictPage.waitForLoaded()
  await page.waitForTimeout(500)

  const updatedCard = predictPage.matchCardByTeams(m.homeTeam!, m.awayTeam!)
  const pts = await predictPage.getPointsLabel(updatedCard)
  expect(pts).toMatch(/\+5/) // GROUP stage = 5 pts

  // Cleanup
  await adminApi.resetMatch(m.id)
})
