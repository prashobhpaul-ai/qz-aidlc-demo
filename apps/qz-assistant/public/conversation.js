// Conversation state for the assistant. No DOM here, so it can be unit tested with node:test.

export const WELCOME = 'Hello. Ask me about AI-DLC, the harness, approval gates, or how this demo keeps credits low.';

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
    // Add one handover card for the question behind the assistant message at index, and take its button away.
    handOver(index) {
      const reply = messages[index];
      if (!reply || !reply.handover) return null;
      const asked = messages.slice(0, index).reverse().find((m) => m.role === 'user');
      const card = { role: 'assistant', text: '', sources: [], kind: 'handover-card', question: asked ? asked.text : '', status: 'Waiting for a person' };
      messages = messages.map((m, i) => (i === index ? { ...m, handover: false } : m));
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
