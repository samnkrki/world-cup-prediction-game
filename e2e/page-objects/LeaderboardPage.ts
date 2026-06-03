import type { Page, Locator } from '@playwright/test'

export class LeaderboardPage {
  readonly page: Page
  readonly predictionsTab: Locator
  readonly bracketTab: Locator
  readonly searchInput: Locator
  readonly loadMoreButton: Locator

  constructor(page: Page) {
    this.page = page
    this.predictionsTab = page.getByRole('button', { name: /Match Predictions/i })
    this.bracketTab = page.getByRole('button', { name: /Bracket Picks/i })
    this.searchInput = page.getByPlaceholder(/search/i)
    this.loadMoreButton = page.getByRole('button', { name: /Load more/i })
  }

  async goto() {
    await this.page.goto('/leaderboard')
  }

  entries() {
    // Each leaderboard entry is a rounded-xl border card with a tabular-nums points value
    return this.page.locator('.rounded-xl.border').filter({
      has: this.page.locator('.tabular-nums'),
    })
  }

  async getEntryCount(): Promise<number> {
    return this.entries().count()
  }

  async search(query: string) {
    await this.searchInput.fill(query)
    await this.page.waitForTimeout(600) // debounce
  }

  async clearSearch() {
    await this.searchInput.clear()
    await this.page.waitForTimeout(600)
  }

  async switchToBracket() {
    await this.bracketTab.click()
    await this.page.waitForTimeout(300)
  }

  async switchToPredictions() {
    await this.predictionsTab.click()
    await this.page.waitForTimeout(300)
  }

  async loadMore() {
    await this.loadMoreButton.click()
    await this.page.waitForTimeout(500)
  }
}
