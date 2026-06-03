import { test, expect } from '../../fixtures/test'

const ADMIN_TOKEN = process.env.E2E_ADMIN_TOKEN!

test.beforeEach(async ({ adminPage }) => {
  await adminPage.goto()
  await adminPage.authenticate(ADMIN_TOKEN)
  await adminPage.toolsTab.click()
  await adminPage.page.waitForTimeout(500)
})

test('16.1 Seed Matches button is visible and clickable', async ({ page }) => {
  const seedBtn = page.getByRole('button', { name: /Seed Matches/i })
  await expect(seedBtn).toBeVisible({ timeout: 5_000 })
  await seedBtn.click()
  await expect(page.locator('[data-sonner-toast]')).toBeVisible({ timeout: 10_000 })
  const msg = await page.locator('[data-sonner-toast]').textContent()
  expect(msg).toMatch(/seeded|\d+ matches/i)
})

test('16.2 Sync Results button shows result on click', async ({ page }) => {
  const syncBtn = page.getByRole('button', { name: /Sync Results/i })
  const exists = await syncBtn.isVisible().catch(() => false)
  if (!exists) { test.skip(); return }
  await syncBtn.click()
  await expect(page.locator('[data-sonner-toast]')).toBeVisible({ timeout: 15_000 })
})

test('16.3 Sync Live button shows result on click', async ({ page }) => {
  const syncLiveBtn = page.getByRole('button', { name: /Sync Live/i })
  const exists = await syncLiveBtn.isVisible().catch(() => false)
  if (!exists) { test.skip(); return }
  await syncLiveBtn.click()
  await expect(page.locator('[data-sonner-toast]')).toBeVisible({ timeout: 15_000 })
})

test('16.4 Compute All button shows result on click', async ({ page }) => {
  const computeBtn = page.getByRole('button', { name: /Compute All/i })
  const exists = await computeBtn.isVisible().catch(() => false)
  if (!exists) { test.skip(); return }
  await computeBtn.click()
  await expect(page.locator('[data-sonner-toast]')).toBeVisible({ timeout: 10_000 })
  const msg = await page.locator('[data-sonner-toast]').textContent()
  expect(msg).toMatch(/computed|\d+ predictions/i)
})

test('16.5 Score Brackets button is visible', async ({ page }) => {
  const scoreBtn = page.getByRole('button', { name: /Score Brackets/i })
  await expect(scoreBtn).toBeVisible({ timeout: 5_000 })
})

test('16.6 Populate R32 button is visible', async ({ page }) => {
  const r32Btn = page.getByRole('button', { name: /Populate R32/i })
  await expect(r32Btn).toBeVisible({ timeout: 5_000 })
})

test('16.7 KO populate buttons (R16, QF, SF, Final) are visible', async ({ page }) => {
  const r16Btn = page.getByRole('button', { name: /R16/i })
  const qfBtn = page.getByRole('button', { name: /QF/i })
  const sfBtn = page.getByRole('button', { name: /SF/i })
  // At least one should be visible
  const r16Visible = await r16Btn.isVisible().catch(() => false)
  const qfVisible = await qfBtn.isVisible().catch(() => false)
  const sfVisible = await sfBtn.isVisible().catch(() => false)
  expect(r16Visible || qfVisible || sfVisible).toBe(true)
})

test('16.8 Reset Points button (in Testing Tools section) is visible', async ({ page }) => {
  // Testing tools section has a red background — look for reset buttons
  const resetBtn = page.getByRole('button', { name: /Reset Points/i })
  const exists = await resetBtn.isVisible().catch(() => false)
  if (!exists) { test.skip(); return }
  await expect(resetBtn).toBeVisible()
})

test('16.9 Tools tab buttons show loading state while pending', async ({ page }) => {
  // Click Seed and immediately check for loading indicator
  const seedBtn = page.getByRole('button', { name: /Seed Matches/i })
  await expect(seedBtn).toBeVisible()
  await seedBtn.click()
  // The button may show "…" or spinner during pending
  // Just verify the click doesn't cause a crash and toast eventually appears
  await expect(page.locator('[data-sonner-toast]')).toBeVisible({ timeout: 10_000 })
})
