// Conversation state for the assistant. No DOM here, so it can be unit tested with node:test.

export const WELCOME = 'Hello. Tell me what happened to your car, or ask a question about roadside help.';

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
