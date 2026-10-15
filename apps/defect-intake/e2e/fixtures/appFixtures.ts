import { test as base, expect } from '@playwright/test';
import { DefectsPage } from '../pages/defectsPage';

type Fixtures = { defectsPage: DefectsPage };

export const test = base.extend<Fixtures>({
  defectsPage: async ({ page }, use) => {
    const defectsPage = new DefectsPage(page);
    await defectsPage.open();
    await use(defectsPage);
  },
});

export { expect };
