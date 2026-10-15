import type { Locator, Page } from '@playwright/test';

export class AssistantPage {
  readonly question: Locator;
  readonly askButton: Locator;
  readonly micButton: Locator;
  readonly speakToggle: Locator;
  readonly stopButton: Locator;
  readonly messages: Locator;
  readonly status: Locator;

  constructor(private readonly page: Page) {
    this.question = page.getByLabel('Your question', { exact: true });
    this.askButton = page.getByRole('button', { name: 'Ask' });
    this.micButton = page.getByRole('button', { name: 'Speak your question' });
    this.speakToggle = page.getByLabel('Speak replies');
    this.stopButton = page.getByRole('button', { name: 'Stop talking' });
    this.messages = page.locator('#messages .msg');
    this.status = page.locator('#status');
  }

  async open(): Promise<void> {
    await this.page.goto('/');
    await this.messages.first().waitFor();
  }

  async ask(text: string): Promise<void> {
    await this.question.fill(text);
    await this.askButton.click();
  }

  lastBotBubble(): Locator {
    return this.page.locator('#messages .msg.bot .bubble').last();
  }

  /** What the page handed to speechSynthesis, captured by the app for tests. */
  spoken(): Promise<string[]> {
    return this.page.evaluate(() => (window as unknown as { qzAssistant: { spoken: string[] } }).qzAssistant.spoken);
  }

  /** Simulates a final speech-recognition result without a microphone. */
  async speakIntoMic(text: string): Promise<void> {
    await this.page.evaluate((t) => (window as unknown as { qzAssistant: { ask: (q: string, v: boolean) => Promise<void> } }).qzAssistant.ask(t, true), text);
  }
}
