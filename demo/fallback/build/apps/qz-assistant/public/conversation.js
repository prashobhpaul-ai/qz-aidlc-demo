// Conversation state for the assistant. No DOM here, so it can be unit tested with node:test.

export const WELCOME = 'Hello. Ask me about AI-DLC, the harness, approval gates, or how this demo keeps credits low.';

export function createConversation(welcome = WELCOME) {
  let messages = [{ role: 'assistant', text: welcome, welcome: true }];
  const count = () => messages.filter((m) => !m.welcome).length;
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
    count,
    // Nothing to clear when only the welcome message is there.
    isEmpty() {
      return count() === 0;
    },
    // Start again: keep only the welcome message.
    clear() {
      messages = messages.filter((m) => m.welcome);
    },
  };
}
