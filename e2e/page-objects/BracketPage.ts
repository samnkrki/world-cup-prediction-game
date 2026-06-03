import type { Page, Locator } from '@playwright/test'

export class BracketPage {
  readonly page: Page
  readonly saveButton: Locator
  readonly progressBar: Locator

  constructor(page: Page) {
    this.page = page
    this.saveButton = page.getByRole('button', { name: /Save Bracket/i })
    this.progressBar = page.locator('.bg-yellow-400.rounded-full').first()
  }

  async goto() {
    await this.page.goto('/bracket')
  }

  async save() {
    await this.saveButton.click()
    await this.page.waitForSelector('text=saved', { timeout: 5_000 })
  }

  async getProgressPercent(): Promise<number> {
    const style = await this.progressBar.getAttribute('style') ?? ''
    const match = style.match(/width:\s*([\d.]+)%/)
    return match ? parseFloat(match[1]) : 0
  }

  /** Pick a group winner/runner-up — clicks the '1st' or '2nd' button next to the team */
  async pickGroupPosition(group: string, team: string, position: '1st' | '2nd') {
    const groupSection = this.page.getByText(`Group ${group}`).locator('..').locator('..')
    const teamRow = groupSection.locator(`text=${team}`).locator('..').locator('..')
    await teamRow.getByRole('button', { name: position }).click()
  }

  /** Check if a KO stage section is visible (not gated) */
  async isStageVisible(stageLabel: string): Promise<boolean> {
    return this.page.getByText(stageLabel).isVisible().catch(() => false)
  }

  /** Check if a stage is locked (shows placeholder/lock text) */
  async isStageLocked(stageLabel: string): Promise<boolean> {
    const section = this.page.getByText(stageLabel).locator('..')
    const lockPlaceholder = section.locator('text=/Complete|locked/i')
    return lockPlaceholder.isVisible().catch(() => false)
  }
}
