import { createConversation } from './conversation.js';
import { speak, stopSpeaking, listen } from './voice.js';

const conversation = createConversation();
const list = document.getElementById('messages');
const form = document.getElementById('ask-form');
const input = document.getElementById('question');
const mic = document.getElementById('mic');
const speakToggle = document.getElementById('speak');
const clearButton = document.getElementById('clear');

function render() {
  list.replaceChildren(
    ...conversation.list().map((m) => {
      const li = document.createElement('li');
      li.className = `message ${m.role}${m.welcome ? ' welcome' : ''}`;
      li.textContent = m.text;
      if (m.sources && m.sources.length) {
        const src = document.createElement('small');
        src.className = 'sources';
        src.textContent = `Source: ${m.sources.map((s) => `${s.doc}, ${s.section}`).join('; ')}`;
        li.append(src);
      }
      return li;
    }),
  );
  list.scrollTop = list.scrollHeight;
  clearButton.disabled = conversation.isEmpty();
}

async function ask(question) {
  const text = question.trim();
  if (!text) return;
  conversation.add('user', text);
  render();
  input.value = '';
  const res = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: text }) });
  const data = await res.json();
  conversation.add('assistant', data.answer || data.error, data.sources || []);
  render();
  if (speakToggle.checked) speak(data.answer || data.error);
}

function clearConversation() {
  stopSpeaking();
  conversation.clear();
  input.value = '';
  render();
  input.focus();
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  ask(input.value);
});

mic.addEventListener('click', () => {
  stopSpeaking();
  const started = listen((text) => ask(text));
  if (!started) mic.title = 'Speech input is not available in this browser';
});

clearButton.addEventListener('click', clearConversation);

for (const b of document.querySelectorAll('.suggestion')) b.addEventListener('click', () => ask(b.textContent));

render();
