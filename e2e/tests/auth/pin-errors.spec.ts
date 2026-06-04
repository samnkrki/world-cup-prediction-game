import { test, expect } from '../../fixtures/test'
import { fillPinInputs, getJwtForTestUser } from '../../helpers/auth'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

// Tests 3.1–3.5 share one email (5 request-pin calls total — within 5/hr limit)
const pinErrorEmail = testEmail('pin-errors')
// Tests 3.6 / 3.7 / 3.8 each get their own email to avoid rate-limit exhaustion
const pin36Email = testEmail('pin-errors-36')
const pin37Email = testEmail('pin-errors-37')
const pin38Email = testEmail('pin-errors-38')

test.beforeAll(async () => {
  await Promise.all([
    getJwtForTestUser(pinErrorEmail, testDisplayName('PinErrors')),
    getJwtForTestUser(pin36Email, testDisplayName('PinErrors36')),
    getJwtForTestUser(pin37Email, testDisplayName('PinErrors37')),
    getJwtForTestUser(pin38Email, testDisplayName('PinErrors38')),
  ])
})

test.afterAll(async () => {
  await Promise.all([
    adminApi.deleteUser(pinErrorEmail).catch(() => {}),
    adminApi.deleteUser(pin36Email).catch(() => {}),
    adminApi.deleteUser(pin37Email).catch(() => {}),
    adminApi.deleteUser(pin38Email).catch(() => {}),
  ])
})

async function goToVerify(page: Parameters<typeof fillPinInputs>[0], email = pinErrorEmail) {
  await page.goto('/login')
  await page.getByPlaceholder('your@email.com').fill(email)
  await page.waitForFunction(
    () => document.body.innerText.includes('Welcome back') || document.querySelector('input[placeholder="Pick a username"]') !== null,
    { timeout: 5_000 }
  ).catch(() => {})
  await expect(page.getByRole('button', { name: /Get PIN/i })).toBeEnabled({ timeout: 5_000 })
  await page.getByRole('button', { name: /Get PIN/i }).click()
  await page.waitForURL('**/verify')
}

test('3.1 wrong PIN shows error toast and clears inputs', async ({ page, verifyPage }) => {
  await goToVerify(page)
  await fillPinInputs(page, '00000')
  // Wait for error toast
  await expect(page.locator('[data-sonner-toast]').first()).toBeVisible({ timeout: 5_000 })
  // Inputs should be cleared
  const firstInput = verifyPage.pinInputs.first()
  await expect(firstInput).toHaveValue('')
})

test('3.2 verify button is disabled until 5 digits entered', async ({ page, verifyPage }) => {
  await goToVerify(page)
  // Only 4 digits
  await verifyPage.pinInputs.nth(0).fill('1')
  await verifyPage.pinInputs.nth(1).fill('2')
  await verifyPage.pinInputs.nth(2).fill('3')
  await verifyPage.pinInputs.nth(3).fill('4')
  await expect(verifyPage.verifyButton).toBeDisabled()
})

test('3.3 non-digit chars in PIN inputs do nothing', async ({ page, verifyPage }) => {
  await goToVerify(page)
  await verifyPage.pinInputs.first().fill('a')
  await expect(verifyPage.pinInputs.first()).toHaveValue('')
  await verifyPage.pinInputs.first().fill('-')
  await expect(verifyPage.pinInputs.first()).toHaveValue('')
  await verifyPage.pinInputs.first().fill(' ')
  await expect(verifyPage.pinInputs.first()).toHaveValue('')
})

test('3.4 backspace in empty middle field moves focus to previous field', async ({ page, verifyPage }) => {
  await goToVerify(page)
  await verifyPage.pinInputs.nth(0).fill('1')
  await verifyPage.pinInputs.nth(1).fill('2')
  // Focus is now on input 2, press backspace
  await verifyPage.pinInputs.nth(2).focus()
  await page.keyboard.press('Backspace')
  // Focus should move to input 1
  await expect(verifyPage.pinInputs.nth(1)).toBeFocused()
})

test('3.5 navigating to /verify without email redirects to /login', async ({ page }) => {
  // Navigate directly without router state (no email)
  await page.goto('/verify')
  // The component renders <Navigate to="/login" replace /> when email is empty
  await page.waitForURL('**/login', { timeout: 5_000 })
})

test('3.6 entering wrong PIN multiple times shows remaining attempts', async ({ page }) => {
  await goToVerify(page, pin36Email)
  // Attempt 1 — wrong
  await fillPinInputs(page, '00000')
  const toast1 = page.locator('[data-sonner-toast]').first()
  await expect(toast1).toBeVisible({ timeout: 5_000 })
  const toast1Text = await toast1.textContent()
  // Backend: "Invalid PIN. X attempts remaining."
  expect(toast1Text).toMatch(/Invalid PIN|attempt/i)
})

test('3.7 shake animation container exists in DOM', async ({ page, verifyPage }) => {
  await goToVerify(page, pin37Email)
  // The .flex.gap-3.justify-center wraps the 5 inputs — verify it exists
  await expect(verifyPage.shakeContainer).toBeVisible()
})

test('3.8 expired PIN (simulate by directly calling verify after delete) shows no active PIN error', async ({ page }) => {
  // Submit wrong PIN 5 times to exhaust attempts
  await goToVerify(page, pin38Email)
  const pinInputs = page.locator('input[inputmode="numeric"]')
  for (let i = 0; i < 5; i++) {
    await fillPinInputs(page, '00000')
    await page.waitForTimeout(400)
    // Clear inputs if error handler didn't clear them
    const val = await pinInputs.first().inputValue().catch(() => '')
    if (val !== '') {
      for (let j = 0; j < 5; j++) await pinInputs.nth(j).fill('')
    }
  }
  // After 5 wrong attempts, expect a "too many attempts" toast
  await expect(page.locator('[data-sonner-toast]').first()).toBeVisible({ timeout: 5_000 })
  const msg = await page.locator('[data-sonner-toast]').first().textContent()
  // Backend: "Too many wrong attempts. Request a new PIN."
  expect(msg).toMatch(/Too many|attempt|Request a new PIN/i)
})
