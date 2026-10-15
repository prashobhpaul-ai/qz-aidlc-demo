import { Page } from '@playwright/test';
import { BasePage } from './basePage';
export class RateQuotePage extends BasePage {
  readonly getPriceButton = this.page.getByRole('button', { name: 'Get Price' });
  readonly totalLabel = this.page.locator('div.totals > span:nth-child(2)');
  constructor(page: Page) { super(page); }
  async getRateQuote(origin: string, destination: string, weight: string) {
    await this.fillTextBox(this.page.getByLabel('Origin'), origin);
    await this.fillTextBox(this.page.getByLabel('Destination'), destination);
    await this.fillTextBox(this.page.getByLabel('Weight'), weight);
    await this.clickOnElement(this.getPriceButton);
  }
  async readTotal(): Promise<string> { return (await this.totalLabel.textContent()) ?? ''; }
}
