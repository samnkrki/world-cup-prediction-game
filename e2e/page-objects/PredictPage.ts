import type { Page, Locator } from '@playwright/test'

export class PredictPage {
  readonly page: Page
  readonly bracketTabButton: Locator
  readonly stageHeaders: Locator
  readonly loadingSkeletons: Locator

  constructor(page: Page) {
    this.page = page
    // The "Bracket" mode tab button
    this.bracketTabButton = page.getByRole('button', { name: /Bracket/i })
    // Stage headers (h2 elements with stage label)
    this.stageHeaders = page.locator('section h2')
    this.loadingSkeletons = page.locator('.animate-pulse')
  }

  async goto() {
    await this.page.goto('/predict')
  }

  async waitForLoaded() {
    // Wait until skeletons are gone
    await this.loadingSkeletons.first().waitFor({ state: 'detached', timeout: 15_000 }).catch(() => {})
  }

  /**
   * Get all match cards on the page (the rounded-xl border divs that are direct children of motion.div)
   */
  matchCards() {
    return this.page.locator('.rounded-xl.border.px-4.py-3')
  }

  /**
   * Get match card by match number — looks for cards containing both team names.
   * Falls back to index if teams not found.
   */
  matchCardByTeams(homeTeam: string, awayTeam: string) {
    return this.page.locator('.rounded-xl.border.px-4.py-3').filter({
      has: this.page.getByText(homeTeam),
    }).filter({
      has: this.page.getByText(awayTeam),
    }).first()
  }

  /**
   * Within a match card, click the home team button.
   */
  async pickHomeInCard(card: Locator) {
    const buttons = card.locator('button.flex-1')
    await buttons.first().click()
  }

  async pickAwayInCard(card: Locator) {
    const buttons = card.locator('button.flex-1')
    await buttons.last().click()
  }

  async pickDrawInCard(card: Locator) {
    await card.getByRole('button', { name: 'Draw' }).click()
  }

  async isCardLocked(card: Locator): Promise<boolean> {
    // Lock icon has data-lucide="lock" or class lucide-lock
    return card.locator('[data-lucide="lock"], .lucide-lock, svg').filter({ hasText: '' }).first().isVisible().catch(() => false)
  }

  async isCardCorrect(card: Locator): Promise<boolean> {
    return (await card.getAttribute('class') ?? '').includes('green-500')
  }

  async isCardWrong(card: Locator): Promise<boolean> {
    return (await card.getAttribute('class') ?? '').includes('red-500')
  }

  async getPointsLabel(card: Locator): Promise<string | null> {
    return card.locator('.text-green-400').textContent().catch(() => null)
  }

  /**
   * Returns first card whose prediction buttons are not disabled.
   * Returns null if all cards are locked.
   */
  async firstUnlockedCard(): Promise<Locator | null> {
    const cards = this.matchCards()
    const count = await cards.count()
    for (let i = 0; i < count; i++) {
      const card = cards.nth(i)
      const homeBtn = card.locator('button.flex-1').first()
      const disabled = await homeBtn.isDisabled().catch(() => true)
      if (!disabled) return card
    }
    return null
  }

  async hasDrawButton(card: Locator): Promise<boolean> {
    return card.getByRole('button', { name: 'Draw' }).isVisible().catch(() => false)
  }

  async isTeamButtonActive(card: Locator, side: 'home' | 'away'): Promise<boolean> {
    const buttons = card.locator('button.flex-1')
    const btn = side === 'home' ? buttons.first() : buttons.last()
    const cls = await btn.getAttribute('class') ?? ''
    return cls.includes('yellow-400')
  }
}
