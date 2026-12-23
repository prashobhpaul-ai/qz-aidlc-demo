// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-24 01:31:33 +05:30
'use strict';

// Page object for the lending desk. Specs talk to the page only through these methods, so a change to the markup is
// fixed here once, not in every test.

const { expect } = require('@playwright/test');

class DeskPage {
  constructor(page) {
    this.page = page;
    this.rows = page.locator('#rows tr');
    this.search = page.getByLabel('Find a loan');
    this.detail = page.locator('.detail');
    this.returnQuantity = page.getByLabel('Shares returned');
    this.returnError = page.locator('#return-error');
    this.activity = page.locator('#activity li');
    this.noMatch = page.getByText('No loan matches your search.');
  }

  // Opens the desk. `at` sets the desk's clock, for example '2026-12-31T15:30'.
  async open({ at } = {}) {
    await this.page.goto(at ? `/?at=${at}` : '/');
    await expect(this.rows.first()).toBeVisible();
  }

  row(id) { return this.page.locator(`#rows tr[data-loan="${id}"]`); }

  async select(id) {
    await this.row(id).getByRole('button', { name: id }).click();
    await expect(this.detail.getByRole('heading', { level: 2 })).toContainText(id);
  }

  async find(text) { await this.search.fill(text); }

  async recordReturn(quantity) {
    await this.returnQuantity.fill(String(quantity));
    await this.detail.getByRole('button', { name: 'Record return' }).click();
  }

  sharesOnLoan() { return this.page.locator('#loan-quantity'); }
}

module.exports = { DeskPage };
