'use strict';

// Page object for the QualiZeal Assistant. Specs talk to the page only through these methods, so a change to the
// markup is fixed here once, not in every test.

const { expect } = require('@playwright/test');

class AssistantPage {
  constructor(page) {
    this.page = page;
    this.messages = page.locator('#messages > li');
    this.input = page.locator('#question');
    this.askButton = page.locator('#ask');
    this.clearButton = page.locator('#clear');
    this.speakToggle = page.locator('#speak');
  }

  // Replace the browser's speech engine with a recorder, so tests can see what was spoken and stopped.
  async useFakeSpeech() {
    await this.page.addInitScript(() => {
      window.__speech = [];
      const fake = {
        speaking: false,
        speak(u) { window.__speech.push({ call: 'speak', text: u.text }); this.speaking = true; },
        cancel() { window.__speech.push({ call: 'cancel' }); this.speaking = false; },
        getVoices() { return []; },
      };
      Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
      window.SpeechSynthesisUtterance = function SpeechSynthesisUtterance(text) { this.text = text; };
    });
  }

  async open() {
    await this.page.goto('/');
    await expect(this.messages.first()).toBeVisible();
  }

  async ask(question) {
    const before = await this.messages.count();
    await this.input.fill(question);
    await this.askButton.click();
    await expect(this.messages).toHaveCount(before + 2);
  }

  // Type a question and press Enter, then wait for the question and its answer to appear.
  async askWithEnter(question) {
    const before = await this.messages.count();
    await this.input.fill(question);
    await this.input.press('Enter');
    await expect(this.messages).toHaveCount(before + 2);
  }

  async pressEnterInQuestionBox() { await this.input.press('Enter'); }
  questionBox() { return this.input; }

  async askSuggestion(text) {
    const before = await this.messages.count();
    await this.page.getByRole('button', { name: text }).click();
    await expect(this.messages).toHaveCount(before + 2);
  }

  async readAnswersAloud(on = true) {
    if (on) await this.speakToggle.check(); else await this.speakToggle.uncheck();
  }

  // Click "Clear conversation" and wait for the page to settle back to the single welcome message.
  async clearConversation() {
    await this.clearButton.click();
    await expect(this.messages).toHaveCount(1);
  }

  // Click "Ask a person" and wait for the handover card to appear.
  async askAPerson() {
    await this.askAPersonButton().click();
    await expect(this.handoverCard()).toBeVisible();
  }

  askAPersonButton() { return this.page.getByRole('button', { name: 'Ask a person' }); }
  handoverCard() { return this.page.locator('#messages > li.handover-card'); }

  messageCount() { return this.messages.count(); }
  lastMessage() { return this.messages.last(); }
  welcomeMessage() { return this.page.locator('#messages > li.welcome'); }
  clearButtonEnabled() { return this.clearButton.isEnabled(); }
  speechLog() { return this.page.evaluate(() => window.__speech || []); }
}

module.exports = { AssistantPage };
