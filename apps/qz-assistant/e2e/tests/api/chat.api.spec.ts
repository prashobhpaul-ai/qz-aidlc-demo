import { test, expect } from '@playwright/test';
import { ChatService } from '../../services/chatService';
import { KNOWN_QUESTIONS, UNKNOWN_QUESTION } from '../../constants/questions';

test.describe('WI-201 | Assistant - chat API', () => {
  test('WI-201 | Assistant - AC1 answers a known question with sources @smoke', async ({ request }) => {
    const res = await new ChatService(request).ask(KNOWN_QUESTIONS.harness);
    expect(res.status()).toBe(200);
    const { data } = await res.json();
    expect(data.answered).toBe(true);
    expect(data.sources.length).toBeGreaterThan(0);
  });

  test('WI-201 | Assistant - AC2 unknown topic is answered honestly @regression', async ({ request }) => {
    const { data } = await (await new ChatService(request).ask(UNKNOWN_QUESTION)).json();
    expect(data.answered).toBe(false);
    expect(data.sources).toEqual([]);
  });

  test('WI-201 | Assistant - AC3 rejects a one-character question @regression', async ({ request }) => {
    const res = await new ChatService(request).ask('a');
    expect(res.status()).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_FAILED');
  });

  test('WI-201 | Assistant - AC7 transcript records voice turns @regression', async ({ request }) => {
    const svc = new ChatService(request);
    await svc.ask(KNOWN_QUESTIONS.gates, true);
    const { data } = await (await svc.transcript()).json();
    expect(data[data.length - 1]).toMatchObject({ question: KNOWN_QUESTIONS.gates, viaVoice: true, answered: true });
  });
});
