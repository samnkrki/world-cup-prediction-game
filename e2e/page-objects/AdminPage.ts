import type { Page, Locator } from '@playwright/test'

export class AdminPage {
  readonly page: Page
  readonly tokenInput: Locator
  readonly enterButton: Locator
  readonly matchesTab: Locator
  readonly usersTab: Locator
  readonly toolsTab: Locator
  readonly userSearchInput: Locator
  readonly matchSearchInput: Locator
  readonly refreshButton: Locator

  constructor(page: Page) {
    this.page = page
    // Token gate elements
    this.tokenInput = page.getByPlaceholder('Admin token')
    this.enterButton = page.getByRole('button', { name: 'Enter' })
    // Admin nav tabs
    this.matchesTab = page.getByRole('button', { name: 'Matches' })
    this.usersTab = page.getByRole('button', { name: 'Users' })
    this.toolsTab = page.getByRole('button', { name: 'Tools' })
    // Search inputs in their respective tabs
    this.userSearchInput = page.getByPlaceholder('Search by name or email')
    this.matchSearchInput = page.getByPlaceholder('Search matches')
    this.refreshButton = page.locator('[title="Refresh"]').or(page.getByRole('button', { name: /refresh/i }))
  }

  async goto() {
    await this.page.goto('/not-an-admin')
  }

  async authenticate(token: string) {
    await this.tokenInput.fill(token)
    await this.enterButton.click()
    // Wait for admin panel to appear — look for the tab navigation
    await this.page.waitForSelector('button:has-text("Matches")', { timeout: 10_000 })
  }

  async authenticateViaKeyboard(token: string) {
    await this.tokenInput.fill(token)
    await this.page.keyboard.press('Enter')
    await this.page.waitForSelector('button:has-text("Matches")', { timeout: 10_000 })
  }

  /**
   * Expand a match row by clicking on it (matches are buttons with #N shown)
   */
  async expandMatchByNumber(matchNumber: number) {
    await this.page.getByText(`#${matchNumber}`).click()
  }

  /**
   * Within an expanded match area, select an outcome
   */
  async selectOutcomeButton(outcome: 'HOME' | 'AWAY' | 'DRAW', homeTeam?: string, awayTeam?: string) {
    // Scope to the expanded match panel — avoids matching the row expand button
    // Outcome buttons render TeamFlag img (alt="${team} flag") + team name text,
    // so their accessible name is "${team} flag ${team}", not just the team name.
    // Use text-based filter within the expanded section instead.
    const expandedPanel = this.page.locator('div.px-4.pb-4.space-y-3').first()
    if (outcome === 'DRAW') {
      await expandedPanel.getByRole('button', { name: 'Draw' }).click()
    } else if (outcome === 'HOME' && homeTeam) {
      await expandedPanel.getByRole('button').filter({ hasText: homeTeam }).first().click()
    } else if (outcome === 'AWAY' && awayTeam) {
      await expandedPanel.getByRole('button').filter({ hasText: awayTeam }).last().click()
    }
  }

  async clickSaveResult() {
    await this.page.getByRole('button', { name: 'Save' }).first().click()
  }

  /**
   * Two-step reset: first click shows confirm, second click executes
   */
  async clickResetMatchConfirm() {
    await this.page.getByRole('button', { name: /Reset match/i }).first().click()
    // ConfirmInline shows a second button — click the last one to confirm
    await this.page.getByRole('button', { name: /Reset/i }).last().click()
  }

  /**
   * Expand a user row by clicking on the user's display name
   */
  async expandUser(displayName: string) {
    await this.page.getByText(displayName).click()
  }

  /**
   * Delete a user: expand row → click Remove → confirm
   */
  async deleteUser(displayName: string) {
    await this.expandUser(displayName)
    await this.page.getByRole('button', { name: /Remove user/i }).click()
    // ConfirmInline second click
    await this.page.getByRole('button', { name: /Remove/i }).last().click()
  }

  async clickToolButton(name: string) {
    await this.toolsTab.click()
    await this.page.getByRole('button', { name }).click()
  }

  async getTotalUsersText(): Promise<string> {
    return (await this.page.locator('text=/\\d+ total members/').textContent()) ?? ''
  }
}
