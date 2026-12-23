// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-24 01:31:33 +05:30
'use strict';

// What the desk already does: the regression suite every story runs against.
const { test, expect } = require('./pages/fixtures');
const { DeskPage } = require('./pages/desk.page');

test.describe('Lending desk', () => {
  test('shows every loan and the desk time', async ({ page }) => {
    const desk = new DeskPage(page);
    await desk.open();
    await expect(desk.rows).toHaveCount(6);
    await expect(page.locator('#desk-time')).toHaveText('Thu 31 Dec 2026, 10:30');
  });

  test('finds loans by borrower, and says so when nothing matches', async ({ page }) => {
    const desk = new DeskPage(page);
    await desk.open();
    await desk.find('northgate');
    await expect(desk.rows).toHaveCount(2);
    await desk.find('no such name');
    await expect(desk.noMatch).toBeVisible();
  });

  test('records a part return and keeps the rest on loan', async ({ page }) => {
    const desk = new DeskPage(page);
    await desk.open();
    await desk.select('L-1042');
    await desk.recordReturn('20,000');
    await expect(desk.sharesOnLoan()).toHaveText('30,000');
    await expect(desk.activity.first()).toContainText('20,000 shares returned by Northgate Securities');
  });

  test('refuses to return more than is on loan', async ({ page }) => {
    const desk = new DeskPage(page);
    await desk.open();
    await desk.select('L-1051');
    await desk.recordReturn(9000);
    await expect(desk.returnError).toHaveText('Only 7,500 shares are on loan.');
    await expect(desk.sharesOnLoan()).toHaveText('7,500');
  });
});
