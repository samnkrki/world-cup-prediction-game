import type { Page, Locator } from '@playwright/test'

export class VerifyPinPage {
  readonly page: Page
  readonly pinInputs: Locator
  readonly verifyButton: Locator
  // The shake container wraps all 5 inputs
  readonly shakeContainer: Locator

  constructor(page: Page) {
    this.page = page
    this.pinInputs = page.locator('input[inputmode="numeric"]')
    this.verifyButton = page.getByRole('button', { name: /Verify PIN/i })
    this.shakeContainer = page.locator('.flex.gap-3.justify-center')
  }

  async goto() {
    await this.page.goto('/verify')
  }

  async fillPin(pin: string) {
    for (let i = 0; i < Math.min(pin.length, 5); i++) {
      await this.pinInputs.nth(i).fill(pin[i])
    }
  }

  async clearAllInputs() {
    for (let i = 0; i < 5; i++) {
      await this.pinInputs.nth(i).fill('')
    }
  }

  async getEmailDisplayed(): Promise<string> {
    // The email is shown as: "We sent a 5-digit PIN to <email>"
    const p = this.page.locator('p.text-white\\/40')
    return (await p.textContent()) ?? ''
  }

  async isButtonDisabled(): Promise<boolean> {
    return this.verifyButton.isDisabled()
  }
}
