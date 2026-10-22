'use strict';

// AID-4 Company assistant with voice (delivered earlier). Kept as a regression suite.
const { test, expect } = require('@playwright/test');
const { AssistantPage } = require('./pages/assistant.page');

test.describe('AID-4 Company assistant with voice', () => {
  test('TC-01 (AC1): a covered question is answered with its source', async ({ page }) => {
    const app = new AssistantPage(page);
    await app.open();
    await app.ask('What are the tool tiers?');
    await expect(app.lastMessage()).toContainText('four tiers');
    await expect(app.lastMessage()).toContainText('Source: tool-tiers.md');
  });

  test('TC-02 (AC2): a question the documents do not cover gets a plain answer', async ({ page }) => {
    const app = new AssistantPage(page);
    await app.open();
    await app.ask('What is the canteen menu on Friday?');
    await expect(app.lastMessage()).toContainText("I don't know");
  });

  test('TC-03 (AC3): answers are read aloud when the person turns it on', async ({ page }) => {
    const app = new AssistantPage(page);
    await app.useFakeSpeech();
    await app.open();
    await app.readAnswersAloud(true);
    await app.askSuggestion('Who approves a gate?');
    const log = await app.speechLog();
    expect(log.some((x) => x.call === 'speak' && /person approves/i.test(x.text))).toBe(true);
  });
});
