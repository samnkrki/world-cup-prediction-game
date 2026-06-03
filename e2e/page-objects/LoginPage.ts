import type { Page, Locator } from '@playwright/test'

export class LoginPage {
  readonly page: Page
  readonly emailInput: Locator
  readonly displayNameInput: Locator
  readonly submitButton: Locator
  readonly welcomeBackMessage: Locator

  constructor(page: Page) {
    this.page = page
    this.emailInput = page.getByPlaceholder('your@email.com')
    this.displayNameInput = page.getByPlaceholder('Pick a username')
    this.submitButton = page.getByRole('button', { name: /Get PIN/i })
    this.welcomeBackMessage = page.getByText(/Welcome back/i)
  }

  async goto() {
    await this.page.goto('/login')
  }

  async enterEmail(email: string) {
    await this.emailInput.fill(email)
    // Wait for check-email API response — either welcome msg or username field appears
    await this.page.waitForFunction(
      () => {
        const msg = document.body.innerText
        return msg.includes('Welcome back') || document.querySelector('input[placeholder="Pick a username"]') !== null
      },
      { timeout: 5_000 }
    ).catch(() => {
      // Timed out — email may be invalid or API slow, continue anyway
    })
  }

  async fillAndSubmit(email: string, opts: { displayName?: string } = {}) {
    await this.enterEmail(email)
    if (opts.displayName) {
      await this.displayNameInput.fill(opts.displayName)
    }
    await this.submitButton.click()
  }

  async isReturningUserState(): Promise<boolean> {
    return this.welcomeBackMessage.isVisible()
  }

  async isNewUserState(): Promise<boolean> {
    return this.displayNameInput.isVisible()
  }
}
