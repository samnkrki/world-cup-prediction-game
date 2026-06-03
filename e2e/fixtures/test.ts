import { test as base } from '@playwright/test'
import { LoginPage } from '../page-objects/LoginPage'
import { VerifyPinPage } from '../page-objects/VerifyPinPage'
import { PredictPage } from '../page-objects/PredictPage'
import { BracketPage } from '../page-objects/BracketPage'
import { LeaderboardPage } from '../page-objects/LeaderboardPage'
import { AdminPage } from '../page-objects/AdminPage'
import { Layout } from '../page-objects/Layout'

type Fixtures = {
  loginPage: LoginPage
  verifyPage: VerifyPinPage
  predictPage: PredictPage
  bracketPage: BracketPage
  leaderboardPage: LeaderboardPage
  adminPage: AdminPage
  layout: Layout
}

export const test = base.extend<Fixtures>({
  loginPage: async ({ page }, use) => { await use(new LoginPage(page)) },
  verifyPage: async ({ page }, use) => { await use(new VerifyPinPage(page)) },
  predictPage: async ({ page }, use) => { await use(new PredictPage(page)) },
  bracketPage: async ({ page }, use) => { await use(new BracketPage(page)) },
  leaderboardPage: async ({ page }, use) => { await use(new LeaderboardPage(page)) },
  adminPage: async ({ page }, use) => { await use(new AdminPage(page)) },
  layout: async ({ page }, use) => { await use(new Layout(page)) },
})

export { expect } from '@playwright/test'
