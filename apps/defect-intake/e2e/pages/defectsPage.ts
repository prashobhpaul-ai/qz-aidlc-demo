import type { Locator, Page } from '@playwright/test';

export class DefectsPage {
  readonly list: Locator;
  readonly titleInput: Locator;
  readonly componentSelect: Locator;
  readonly severitySelect: Locator;
  readonly reporterInput: Locator;
  readonly logButton: Locator;
  readonly formMessage: Locator;
  readonly statusFilter: Locator;
  readonly severityFilter: Locator;

  constructor(private readonly page: Page) {
    this.list = page.locator('#defects');
    this.titleInput = page.getByLabel('Title');
    this.componentSelect = page.locator('#log select[name="component"]');
    this.severitySelect = page.locator('#log select[name="severity"]');
    this.reporterInput = page.getByLabel('Reported by');
    this.logButton = page.getByRole('button', { name: 'Log defect' });
    this.formMessage = page.locator('#form-msg');
    this.statusFilter = page.locator('#filters select[name="status"]');
    this.severityFilter = page.locator('#filters select[name="severity"]');
  }

  async open(): Promise<void> {
    await this.page.goto('/');
    await this.list.locator('.defect').first().waitFor();
  }

  defectRow(id: string): Locator {
    return this.list.locator(`.defect[data-id="${id}"]`);
  }

  async logDefect(title: string, component: string, severity: string, reporter: string): Promise<void> {
    await this.titleInput.fill(title);
    await this.componentSelect.selectOption(component);
    await this.severitySelect.selectOption(severity);
    await this.reporterInput.fill(reporter);
    await this.logButton.click();
  }
}
