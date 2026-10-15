import { test as base } from '@playwright/test';
import { RateQuotePage } from '../pages/rateQuotePage';
export const test = base.extend<{ rateQuotePage: RateQuotePage }>({
  rateQuotePage: async ({ page }, use) => {
    await use(new RateQuotePage(page));
  },
});
export { expect } from '@playwright/test';
