import { Page, Locator } from '@playwright/test';
export class BasePage {
  constructor(public page: Page) {}
  async clickOnElement(locator: Locator) { await locator.click(); }
  async fillTextBox(locator: Locator, text: string) { await locator.fill(text); }
  async waitForNumberOfSeconds(n: number) { await this.page.waitForTimeout(n * 1000); }
}
