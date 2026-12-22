// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-22 18:23:25 +05:30
// Conversation state for the assistant. No DOM here, so it can be unit tested with node:test.

export const WELCOME = 'Hello. Ask me about AI-DLC, the harness, approval gates, or how this demo keeps credits low.';

export const HANDOVER_STATUS = 'Waiting for a person';

export function createConversation(welcome = WELCOME) {
  let messages = [{ role: 'assistant', text: welcome, welcome: true }];
  return {
    list() {
      return messages.slice();
    },
    add(role, text, sources = [], extra = {}) {
      if (role !== 'user' && role !== 'assistant') throw new Error(`unknown role: ${role}`);
      const message = { role, text: String(text), sources, ...extra };
      messages = [...messages, message];
      return message;
    },
    // Replace the reply's "Ask a person" offer with a handover card for the question that led to it.
    handOver(index) {
      const reply = messages[index];
      const asked = messages[index - 1];
      if (!reply || !reply.canHandOver || !asked || asked.role !== 'user') return null;
      messages = messages.map((m, i) => (i === index ? { ...m, canHandOver: false } : m));
      const card = { role: 'assistant', kind: 'handover', text: asked.text, question: asked.text, status: HANDOVER_STATUS, sources: [] };
      messages = [...messages, card];
      return card;
    },
    // Messages a person exchanged, not counting the welcome message.
    count() {
      return messages.filter((m) => !m.welcome).length;
    },
    // Remove every exchanged message and restore the single welcome message.
    clear() {
      messages = [{ role: 'assistant', text: welcome, welcome: true }];
    },
  };
}
