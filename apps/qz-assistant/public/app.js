import { createConversation } from './conversation.js';
import { speak, stopSpeaking, listen } from './voice.js';

const conversation = createConversation();
const list = document.getElementById('messages');
const form = document.getElementById('ask-form');
const input = document.getElementById('question');
const mic = document.getElementById('mic');
const clear = document.getElementById('clear');
const speakToggle = document.getElementById('speak');

function render() {
  list.replaceChildren(
    ...conversation.list().map((m, i) => {
      const li = document.createElement('li');
      if (m.kind === 'handover-card') {
        li.className = 'message assistant handover-card';
        const question = document.createElement('p');
        question.className = 'handover-question';
        question.textContent = m.question;
        const status = document.createElement('p');
        status.className = 'handover-status';
        status.textContent = m.status;
        li.append(question, status);
        return li;
      }
      li.className = `message ${m.role}${m.welcome ? ' welcome' : ''}`;
      li.textContent = m.text;
      if (m.sources && m.sources.length) {
        const src = document.createElement('small');
        src.className = 'sources';
        src.textContent = `Source: ${m.sources.map((s) => `${s.doc}, ${s.section}`).join('; ')}`;
        li.append(src);
      }
      if (m.handover) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'handover';
        button.textContent = 'Ask a person';
        button.addEventListener('click', () => {
          conversation.handOver(i);
          render();
        });
        li.append(button);
      }
      return li;
    }),
  );
  list.scrollTop = list.scrollHeight;
  clear.disabled = conversation.count() === 0;
}

async function ask(question) {
  const text = question.trim();
  if (!text) return;
  conversation.add('user', text);
  render();
  input.value = '';
  const res = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: text }) });
  const data = await res.json();
  const offerPerson = data.confident === false && !data.refused;
  conversation.add('assistant', data.answer || data.error, data.sources || [], offerPerson ? { handover: true } : {});
  render();
  if (speakToggle.checked) speak(data.answer || data.error);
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

clear.addEventListener('click', () => {
  stopSpeaking();
  conversation.clear();
  render();
});

for (const b of document.querySelectorAll('.suggestion')) b.addEventListener('click', () => ask(b.textContent));

render();
