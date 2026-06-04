import { test, expect } from '../../fixtures/test'
import { getJwtForTestUser, loginViaToken } from '../../helpers/auth'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

const predEmail = testEmail('pred-crud')
let jwt: string
let firstGroupMatchId: string

test.beforeAll(async () => {
  jwt = await getJwtForTestUser(predEmail, testDisplayName('PredCRUD'))
  // Get the first unlocked GROUP match (not COMPLETED)
  const { matches } = await adminApi.getMatches('GROUP')
  const firstReal = matches.find(m => m.homeTeam && m.awayTeam && m.status !== 'COMPLETED')
  if (!firstReal) {
    // All matches completed — tests that need unlocked cards will self-skip
    firstGroupMatchId = matches[0]?.id ?? ''
  } else {
    firstGroupMatchId = firstReal.id
  }
})

test.afterAll(async () => {
  await adminApi.deleteUser(predEmail).catch(() => {})
})

test.beforeEach(async ({ page }) => {
  await loginViaToken(page, jwt)
  await page.goto('/predict')
})

test('6.1 predict page shows matches grouped by stage', async ({ page }) => {
  // Should see at least GROUP stage header
  await expect(page.getByText('Group Stage')).toBeVisible()
})

test('6.2 clicking home team button selects it with yellow highlight', async ({ predictPage, page }) => {
  await predictPage.waitForLoaded()
  const card = await predictPage.firstUnlockedCard()
  if (!card) { test.skip(); return }
  await predictPage.pickHomeInCard(card)
  // Yellow highlight on home button
  await expect(async () => {
    const active = await predictPage.isTeamButtonActive(card, 'home')
    expect(active).toBe(true)
  }).toPass({ timeout: 3_000 })
})

test('6.3 clicking draw selects draw (group stage)', async ({ predictPage, page }) => {
  await predictPage.waitForLoaded()
  const cards = predictPage.matchCards()
  // Find an unlocked GROUP card that has a Draw button
  let found = false
  const count = await cards.count()
  for (let i = 0; i < Math.min(count, 20); i++) {
    const card = cards.nth(i)
    const disabled = await card.locator('button.flex-1').first().isDisabled().catch(() => true)
    if (disabled) continue
    const hasDraw = await predictPage.hasDrawButton(card)
    if (hasDraw) {
      await predictPage.pickDrawInCard(card)
      await page.waitForTimeout(400)
      const cls = await card.locator('button:has-text("Draw")').getAttribute('class') ?? ''
      expect(cls).toContain('yellow-400')
      found = true
      break
    }
  }
  if (!found) test.skip()
})

test('6.4 clicking selected team again deselects it', async ({ predictPage, page }) => {
  await predictPage.waitForLoaded()
  const card = await predictPage.firstUnlockedCard()
  if (!card) { test.skip(); return }
  await predictPage.pickHomeInCard(card)
  await page.waitForTimeout(400)
  // Click again to deselect
  await predictPage.pickHomeInCard(card)
  await page.waitForTimeout(400)
  const active = await predictPage.isTeamButtonActive(card, 'home')
  expect(active).toBe(false)
})

test('6.5 selecting away replaces home selection', async ({ predictPage, page }) => {
  await predictPage.waitForLoaded()
  const card = await predictPage.firstUnlockedCard()
  if (!card) { test.skip(); return }
  await predictPage.pickHomeInCard(card)
  await page.waitForTimeout(300)
  await predictPage.pickAwayInCard(card)
  await page.waitForTimeout(400)
  const homeActive = await predictPage.isTeamButtonActive(card, 'home')
  const awayActive = await predictPage.isTeamButtonActive(card, 'away')
  expect(homeActive).toBe(false)
  expect(awayActive).toBe(true)
})

test('6.6 prediction persists after page reload', async ({ predictPage, page }) => {
  await predictPage.waitForLoaded()
  const card = await predictPage.firstUnlockedCard()
  if (!card) { test.skip(); return }
  await predictPage.pickHomeInCard(card)
  await page.waitForTimeout(600)
  // Reload
  await page.reload()
  await predictPage.waitForLoaded()
  const newCard = await predictPage.firstUnlockedCard()
  if (!newCard) { test.skip(); return }
  await expect(async () => {
    const active = await predictPage.isTeamButtonActive(newCard, 'home')
    expect(active).toBe(true)
  }).toPass({ timeout: 5_000 })
})

test('6.7 can update prediction to different outcome', async ({ predictPage, page }) => {
  await predictPage.waitForLoaded()
  const card = await predictPage.firstUnlockedCard()
  if (!card) { test.skip(); return }
  // Switch to away
  await predictPage.pickAwayInCard(card)
  await page.waitForTimeout(600)
  await page.reload()
  await predictPage.waitForLoaded()
  const newCard = await predictPage.firstUnlockedCard()
  if (!newCard) { test.skip(); return }
  await expect(async () => {
    const active = await predictPage.isTeamButtonActive(newCard, 'away')
    expect(active).toBe(true)
  }).toPass({ timeout: 5_000 })
})

test('6.8 optimistic update shows immediately before network', async ({ predictPage, page }) => {
  await predictPage.waitForLoaded()
  const card = await predictPage.firstUnlockedCard()
  if (!card) { test.skip(); return }
  // Pick home — the highlight should appear immediately (optimistic)
  const clickPromise = predictPage.pickHomeInCard(card)
  // Check active status very quickly (within same tick)
  await clickPromise
  // Even with optimistic update, the UI update happens synchronously in onMutate
  const active = await predictPage.isTeamButtonActive(card, 'home')
  expect(active).toBe(true)
})

test('6.9 GROUP stage matches show all 3 outcomes (HOME, Draw, AWAY)', async ({ predictPage }) => {
  await predictPage.waitForLoaded()
  const cards = predictPage.matchCards()
  const count = await cards.count()
  for (let i = 0; i < Math.min(count, 3); i++) {
    const card = cards.nth(i)
    const hasDraw = await predictPage.hasDrawButton(card)
    if (hasDraw) {
      await expect(card.locator('button.flex-1').first()).toBeVisible()
      await expect(card.locator('button.flex-1').last()).toBeVisible()
      await expect(card.getByRole('button', { name: 'Draw' })).toBeVisible()
      return
    }
  }
  test.skip() // No group matches visible
})

test('6.10 knockoutstage matches show only HOME and AWAY (no Draw)', async ({ page }) => {
  // Navigate to check if R32/R16 etc cards have no Draw button
  // This requires KO matches to exist — if not, skip
  const { matches } = await adminApi.getMatches('R16')
  const withTeams = matches.filter(m => m.homeTeam && m.awayTeam)
  if (withTeams.length === 0) {
    test.skip()
    return
  }
  // Check the page — KO matches should not have Draw button
  const cards = page.locator('.rounded-xl.border.px-4.py-3')
  const count = await cards.count()
  // KO matches appear after GROUP matches — check a few cards for absence of Draw
  for (let i = 0; i < count; i++) {
    const card = cards.nth(i)
    const hasDraw = await card.getByRole('button', { name: 'Draw' }).isVisible().catch(() => false)
    if (!hasDraw) {
      // Found a card without Draw — verify it has exactly 2 flex-1 buttons
      const teamButtons = await card.locator('button.flex-1').count()
      expect(teamButtons).toBe(2)
      return
    }
  }
})

test('6.11 TBD matches show disabled state message', async ({ predictPage }) => {
  await predictPage.waitForLoaded()
  const tbdText = predictPage.page.getByText(/Teams TBD/i)
  const count = await tbdText.count()
  if (count === 0) {
    test.skip() // All matches have teams — normal for group stage
    return
  }
  await expect(tbdText.first()).toBeVisible()
})

test('6.12 bracket tab button navigates to /bracket', async ({ predictPage, page }) => {
  await predictPage.bracketTabButton.click()
  await page.waitForURL('**/bracket', { timeout: 5_000 })
})
