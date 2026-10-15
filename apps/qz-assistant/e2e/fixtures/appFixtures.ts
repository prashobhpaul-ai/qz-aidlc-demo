import { test as base, expect } from '@playwright/test';
import { AssistantPage } from '../pages/assistantPage';

type Fixtures = { assistantPage: AssistantPage };

export const test = base.extend<Fixtures>({
  assistantPage: async ({ page }, use) => {
    const assistantPage = new AssistantPage(page);
    await assistantPage.open();
    await use(assistantPage);
  },
});

export { expect };
