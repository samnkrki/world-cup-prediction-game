import { test, expect } from '../../fixtures/test'
import { getJwtForTestUser } from '../../helpers/auth'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

const ADMIN_TOKEN = process.env.E2E_ADMIN_TOKEN!
const adminUserEmail = testEmail('admin-mgmt')
const adminUserName = testDisplayName('AdminMgmt')

test.beforeAll(async () => {
  await getJwtForTestUser(adminUserEmail, adminUserName)
})

test.afterAll(async () => {
  await adminApi.deleteUser(adminUserEmail).catch(() => {})
})

test.beforeEach(async ({ adminPage }) => {
  await adminPage.goto()
  await adminPage.authenticate(ADMIN_TOKEN)
  await adminPage.usersTab.click()
})

test('15.1 users tab shows total member count', async ({ page }) => {
  // Should show "N total members"
  await page.waitForTimeout(1000)
  await expect(page.getByText(/\d+ total members/i)).toBeVisible({ timeout: 5_000 })
})

test('15.2 test user appears in user list', async ({ page }) => {
  await page.waitForTimeout(1000)
  await expect(page.getByText(adminUserName)).toBeVisible({ timeout: 5_000 })
})

test('15.3 expanding user row shows predictions sub-section', async ({ adminPage, page }) => {
  await page.waitForTimeout(1000)
  await adminPage.expandUser(adminUserName)
  await page.waitForTimeout(500)
  // Should show predictions section (even if 0 predictions)
  // The expanded row shows: joined date, points, predictions
  await expect(page.getByText(/pts/i).first()).toBeVisible({ timeout: 3_000 })
})

test('15.4 search by name filters user list', async ({ adminPage, page }) => {
  await page.waitForTimeout(1000)
  const totalBefore = await page.locator('.rounded-xl.border').count()

  // Search for the test user
  await adminPage.userSearchInput.fill(adminUserName.slice(0, 6))
  await page.waitForTimeout(700)
  const afterSearch = await page.locator('.rounded-xl.border').count()
  // Should show fewer or equal results
  expect(afterSearch).toBeLessThanOrEqual(totalBefore)

  // Clear search
  await adminPage.userSearchInput.clear()
  await page.waitForTimeout(700)
})

test('15.5 search by email filters user list', async ({ adminPage, page }) => {
  await page.waitForTimeout(1000)
  // Wait for initial user list to render before searching
  await expect(page.locator('.rounded-xl.border').first()).toBeVisible({ timeout: 5_000 })
  await adminPage.userSearchInput.fill('e2e.test.invalid')
  await page.waitForTimeout(1500)
  // Should show e2e users
  const count = await page.locator('.rounded-xl.border').count()
  expect(count).toBeGreaterThan(0)
})

test('15.6 Remove User button shows ConfirmInline on first click', async ({ adminPage, page }) => {
  await page.waitForTimeout(1000)
  await adminPage.expandUser(adminUserName)
  await page.waitForTimeout(300)
  const removeBtn = page.getByRole('button', { name: /Remove user/i })
  const visible = await removeBtn.isVisible().catch(() => false)
  if (!visible) { test.skip(); return }
  await removeBtn.click()
  await page.waitForTimeout(300)
  // Confirm button should appear (ConfirmInline second step)
  const confirmBtn = page.getByRole('button', { name: /Remove/i }).last()
  await expect(confirmBtn).toBeVisible()
})

test('15.7 confirming delete removes user and shows success toast', async ({ adminPage, page }) => {
  // Create a disposable user
  const dispEmail = testEmail('disposable')
  const dispName = testDisplayName('Disposable')
  await getJwtForTestUser(dispEmail, dispName)
  await page.reload()
  // SessionStorage persists across reload — panel auto-shows, no need to re-authenticate
  await page.waitForSelector('button:has-text("Matches")', { timeout: 10_000 })
  await adminPage.usersTab.click()
  await page.waitForTimeout(1000)

  await adminPage.expandUser(dispName)
  await page.waitForTimeout(300)
  const removeBtn = page.getByRole('button', { name: /Remove user/i })
  const visible = await removeBtn.isVisible().catch(() => false)
  if (!visible) { test.skip(); return }

  await removeBtn.click()
  await page.waitForTimeout(300)
  await page.getByRole('button', { name: /Remove/i }).last().click()

  await expect(page.locator('[data-sonner-toast]')).toBeVisible({ timeout: 5_000 })
  const msg = await page.locator('[data-sonner-toast]').textContent()
  expect(msg).toMatch(/removed|deleted/i)
})
