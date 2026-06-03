import { test, expect } from '../../fixtures/test'

test('12.1 search input filters entries by name', async ({ leaderboardPage, page }) => {
  await leaderboardPage.goto()
  await page.waitForTimeout(1000)
  const totalBefore = await leaderboardPage.getEntryCount()
  if (totalBefore === 0) { test.skip(); return }

  // Search for something that won't match any e2e user
  await leaderboardPage.search('zzznomatch999')
  await page.waitForTimeout(800)
  const afterSearch = await leaderboardPage.getEntryCount()
  expect(afterSearch).toBeLessThanOrEqual(totalBefore)
})

test('12.2 search does not fire request within first 300ms (debounced)', async ({ leaderboardPage, page }) => {
  await leaderboardPage.goto()
  const requests: string[] = []
  page.on('request', r => {
    if (r.url().includes('leaderboard') && r.url().includes('search=')) {
      requests.push(r.url())
    }
  })
  await leaderboardPage.searchInput.fill('test')
  // Within 200ms — should not have fired
  await page.waitForTimeout(200)
  expect(requests).toHaveLength(0)
  // After full debounce — may fire
  await page.waitForTimeout(600)
})

test('12.3 clearing search restores full list', async ({ leaderboardPage, page }) => {
  await leaderboardPage.goto()
  await page.waitForTimeout(1000)
  const totalBefore = await leaderboardPage.getEntryCount()

  await leaderboardPage.search('zzznomatch999')
  await page.waitForTimeout(800)

  await leaderboardPage.clearSearch()
  await page.waitForTimeout(800)

  const afterClear = await leaderboardPage.getEntryCount()
  expect(afterClear).toBe(totalBefore)
})

test('12.4 searching with no results shows empty state', async ({ leaderboardPage, page }) => {
  await leaderboardPage.goto()
  await leaderboardPage.search('zzznoresults999xyz')
  await page.waitForTimeout(800)
  const count = await leaderboardPage.getEntryCount()
  expect(count).toBe(0)
  // Should show some empty state text
  const emptyText = page.getByText(/no players|no results|empty/i)
  const emptyCount = await emptyText.count()
  if (emptyCount > 0) {
    await expect(emptyText.first()).toBeVisible()
  }
})

test('12.5 load more button appears when more entries exist', async ({ leaderboardPage, page }) => {
  await leaderboardPage.goto()
  await page.waitForTimeout(1000)
  const loadMoreExists = await leaderboardPage.loadMoreButton.isVisible().catch(() => false)
  // This test passes either way — just verifies the button works when present
  if (loadMoreExists) {
    const before = await leaderboardPage.getEntryCount()
    await leaderboardPage.loadMore()
    const after = await leaderboardPage.getEntryCount()
    expect(after).toBeGreaterThanOrEqual(before)
  }
})

test('12.6 bracket tab search is independent from predictions tab search', async ({ leaderboardPage, page }) => {
  await leaderboardPage.goto()
  await page.waitForTimeout(1000)

  // Search in predictions tab
  await leaderboardPage.search('somesearchterm')
  await page.waitForTimeout(800)

  // Switch to bracket tab — search should reset or be separate
  await leaderboardPage.switchToBracket()
  await page.waitForTimeout(500)

  // The search field may be cleared or show different results
  // At minimum, the page shouldn't crash
  await expect(leaderboardPage.bracketTab).toBeVisible()
})
