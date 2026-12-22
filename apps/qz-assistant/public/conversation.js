// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-22 15:21:35 +05:30
// Conversation state for the assistant. No DOM here, so it can be unit tested with node:test.

export const WELCOME = 'Hello. Ask me about AI-DLC, the harness, approval gates, or how this demo keeps credits low.';

export function createConversation(welcome = WELCOME) {
  let messages = [{ role: 'assistant', text: welcome, welcome: true }];
  return {
    list() {
      return messages.slice();
    },
    add(role, text, sources = []) {
      if (role !== 'user' && role !== 'assistant') throw new Error(`unknown role: ${role}`);
      const message = { role, text: String(text), sources };
      messages = [...messages, message];
      return message;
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
