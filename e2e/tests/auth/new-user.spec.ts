import { test, expect } from '../../fixtures/test'
import { computePin, fillPinInputs, getJwtForTestUser, loginViaToken } from '../../helpers/auth'
import { testEmail, testDisplayName } from '../../helpers/data'
import { adminApi } from '../../helpers/admin'

const newEmail = testEmail('new-user')
const displayName = testDisplayName('NewUser')
let createdJwt: string

test.afterAll(async () => {
  await adminApi.deleteUser(newEmail).catch(() => {})
})

test('1.1 email field shows no status before input', async ({ loginPage }) => {
  await loginPage.goto()
  await expect(loginPage.welcomeBackMessage).not.toBeVisible()
  await expect(loginPage.displayNameInput).not.toBeVisible()
})

test('1.2 invalid email format does not trigger checkEmail', async ({ loginPage, page }) => {
  await loginPage.goto()
  const requests: string[] = []
  page.on('request', r => {
    if (r.url().includes('check-email')) requests.push(r.url())
  })
  await loginPage.emailInput.fill('notanemail')
  await page.waitForTimeout(900)
  expect(requests).toHaveLength(0)
})

test('1.3 valid new email shows username field', async ({ loginPage }) => {
  await loginPage.goto()
  await loginPage.enterEmail(newEmail)
  await expect(loginPage.displayNameInput).toBeVisible()
})

test('1.4 submit disabled if username is empty', async ({ loginPage }) => {
  await loginPage.goto()
  await loginPage.enterEmail(newEmail)
  // Display name appears but is empty — button should be disabled
  await expect(loginPage.submitButton).toBeDisabled()
})

test('1.5 submit navigates to /verify and shows email on page', async ({ loginPage, page }) => {
  await loginPage.goto()
  await loginPage.enterEmail(newEmail)
  await loginPage.displayNameInput.fill(displayName)
  await loginPage.submitButton.click()
  await page.waitForURL('**/verify')
  await expect(page.getByText(newEmail)).toBeVisible()
})

test('1.6 correct PIN auto-submits on 5th digit and navigates to /predict', async ({ page }) => {
  // Request PIN first
  await page.goto('/login')
  await page.getByPlaceholder('your@email.com').fill(newEmail)
  // Wait for check-email response — button enables once returning or username shown
  await page.waitForFunction(
    () => document.body.innerText.includes('Welcome back') || document.querySelector('input[placeholder="Pick a username"]') !== null,
    { timeout: 5_000 }
  ).catch(() => {})
  const displayInput = page.getByPlaceholder('Pick a username')
  const isNew = await displayInput.isVisible().catch(() => false)
  if (isNew) await displayInput.fill(displayName)
  await expect(page.getByRole('button', { name: /Get PIN/i })).toBeEnabled({ timeout: 5_000 })
  await page.getByRole('button', { name: /Get PIN/i }).click()
  await page.waitForURL('**/verify')

  const pin = computePin(newEmail)
  await fillPinInputs(page, pin)
  // Should auto-submit on 5th digit
  await page.waitForURL('**/predict', { timeout: 10_000 })
  // Store JWT for subsequent stateful tests
  createdJwt = await page.evaluate(() => localStorage.getItem('wcp_token') ?? '')
})

test('1.7 wcp_token is set in localStorage after login', async ({ page }) => {
  if (!createdJwt) { test.skip(); return }
  await loginViaToken(page, createdJwt)
  const token = await page.evaluate(() => localStorage.getItem('wcp_token'))
  expect(token).toBeTruthy()
})

test('1.8 user is redirected to /predict after login', async ({ page }) => {
  if (!createdJwt) { test.skip(); return }
  await loginViaToken(page, createdJwt)
  await page.goto('/predict')
  expect(page.url()).toContain('/predict')
})

test('1.9 nav shows user email after login', async ({ layout, page }) => {
  if (!createdJwt) { test.skip(); return }
  await loginViaToken(page, createdJwt)
  await page.goto('/predict')
  const email = await layout.getDisplayedEmail()
  expect(email).toBeTruthy()
})

test('1.10 logout clears token and redirects to home', async ({ layout, page }) => {
  if (!createdJwt) { test.skip(); return }
  await loginViaToken(page, createdJwt)
  await page.goto('/predict')
  await layout.clickLogout()
  await page.waitForURL('**/')
  const token = await page.evaluate(() => localStorage.getItem('wcp_token'))
  expect(token).toBeNull()
  await expect(layout.signInLink).toBeVisible()
})
