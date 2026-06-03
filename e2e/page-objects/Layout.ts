import type { Page, Locator } from '@playwright/test'

export class Layout {
  readonly page: Page
  readonly logo: Locator
  readonly signInLink: Locator
  readonly logoutButton: Locator
  readonly leaderboardLink: Locator
  readonly emailDisplay: Locator

  constructor(page: Page) {
    this.page = page
    this.logo = page.getByText('KHELDIM')
    // Sign In is a link (not authed state)
    this.signInLink = page.getByRole('link', { name: 'Sign In' })
    // Logout button — has title="Log out"
    this.logoutButton = page.locator('[title="Log out"]')
    this.leaderboardLink = page.getByRole('link', { name: /Global/i })
    // Email display in nav (span with truncate class)
    this.emailDisplay = page.locator('nav span.truncate')
  }

  async clickLogout() {
    await this.logoutButton.click()
  }

  async isLoggedIn(): Promise<boolean> {
    return this.logoutButton.isVisible()
  }

  async getDisplayedEmail(): Promise<string> {
    return (await this.emailDisplay.textContent()) ?? ''
  }
}
