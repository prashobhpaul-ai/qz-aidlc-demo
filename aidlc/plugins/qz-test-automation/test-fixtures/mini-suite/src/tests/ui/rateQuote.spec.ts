import { test, expect } from '@playwright/test';
import { RateQuotePage } from '../../pages/rateQuotePage';

test.only('DEMO-201 | Rate Quote - shows the total @regression', async ({ page }) => {
  const rq = new RateQuotePage(page);
  await rq.getRateQuote('AAA', 'BBB', '10');
  await page.waitForTimeout(3000);
  expect(await rq.readTotal()).toContain('$');
});
