import { test, expect } from '../../fixtures/appFixtures';
import { KNOWN_QUESTIONS, UNKNOWN_QUESTION } from '../../constants/questions';

test.describe('WI-201 | Assistant - chat with voice', () => {
  test('WI-201 | Assistant - AC1 typed question shows an answer with sources @uiSmoke', async ({ assistantPage }) => {
    await assistantPage.ask(KNOWN_QUESTIONS.tiers);
    await expect(assistantPage.lastBotBubble()).toContainText('Tier 0 is read only');
    await expect(assistantPage.lastBotBubble().locator('.sources')).toBeVisible();
  });

  test('WI-201 | Assistant - AC2 unknown question shows the honest reply without sources @uiRegression', async ({ assistantPage }) => {
    await assistantPage.ask(UNKNOWN_QUESTION);
    await expect(assistantPage.lastBotBubble()).toContainText("don't have that");
    await expect(assistantPage.lastBotBubble().locator('.sources')).toHaveCount(0);
  });

  test('WI-201 | Assistant - AC4 reply is handed to speech synthesis and Stop silences it @uiRegression', async ({ assistantPage }) => {
    await assistantPage.ask(KNOWN_QUESTIONS.credits);
    await expect(assistantPage.lastBotBubble()).toContainText('deterministic path');
    await expect.poll(() => assistantPage.spoken()).toHaveLength(1);
    await assistantPage.stopButton.click();
    await expect(assistantPage.status).toHaveText('');
  });

  test('WI-201 | Assistant - AC5 a spoken question is submitted and the reply is spoken back @uiRegression', async ({ assistantPage }) => {
    await assistantPage.speakIntoMic(KNOWN_QUESTIONS.gates);
    await expect(assistantPage.lastBotBubble()).toContainText('approval gate');
    await expect.poll(() => assistantPage.spoken()).toHaveLength(1);
  });

  test('WI-201 | Assistant - AC6 microphone state matches browser support @uiRegression', async ({ assistantPage, page }) => {
    const supported = await page.evaluate(() => 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
    if (supported) await expect(assistantPage.micButton).toBeEnabled();
    else await expect(assistantPage.micButton).toBeDisabled();
    await expect(assistantPage.question).toBeEditable();
  });
});
