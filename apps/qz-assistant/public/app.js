// QualiZeal Assistant UI. Plain ES module. Voice in: SpeechRecognition. Voice out: speechSynthesis.
// Both are browser features; nothing but the question text goes to the server.

const $ = (s) => document.querySelector(s);
const messages = $('#messages');
const form = $('#ask');
const input = $('#question');
const mic = $('#mic');
const speakToggle = $('#speak');
const voiceSelect = $('#voice');
const status = $('#status');

const synth = window.speechSynthesis;
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') n.className = v; else n.setAttribute(k, v); }
  for (const c of children.flat()) if (c !== null && c !== undefined) n.append(c);
  return n;
}

function addMessage(who, content) {
  const li = el('li', { class: `msg ${who}` }, content);
  messages.append(li);
  li.scrollIntoView({ block: 'end' });
  return li;
}

function setStatus(text) { status.textContent = text; }

// ---- voice out ----
function loadVoices() {
  if (!synth) return;
  const voices = synth.getVoices().filter((v) => v.lang.startsWith('en'));
  voiceSelect.replaceChildren(...voices.map((v) => el('option', { value: v.name }, `${v.name} (${v.lang})`)));
  const preferred = voices.find((v) => /Google UK English Female|Microsoft (Aria|Sonia|Libby)|Samantha/i.test(v.name));
  if (preferred) voiceSelect.value = preferred.name;
}

function speak(text) {
  if (!synth || !speakToggle.checked || !text) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voice = synth.getVoices().find((v) => v.name === voiceSelect.value);
  if (voice) u.voice = voice;
  u.rate = 1;
  u.onstart = () => setStatus('Speaking…');
  u.onend = () => setStatus('');
  synth.speak(u);
}

// ---- ask ----
async function ask(question, viaVoice = false) {
  const q = question.trim();
  if (!q) return;
  addMessage('user', el('div', { class: 'bubble' }, q));
  input.value = '';
  setStatus('Thinking…');
  try {
    const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q, viaVoice }) });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error?.message || 'Request failed');
    const d = body.data;
    addMessage('bot', el('div', { class: `bubble${d.answered ? '' : ' unanswered'}` },
      d.title ? el('div', { class: 'title' }, d.title) : null,
      el('div', { class: 'text' }, d.text),
      d.sources.length ? el('div', { class: 'sources' }, 'Sources: ', d.sources.map((s) => el('span', { title: s.file }, s.title))) : null,
    ));
    setStatus('');
    speak(d.text);
  } catch (err) {
    addMessage('bot', el('div', { class: 'bubble unanswered' }, `Sorry, something went wrong: ${err.message}`));
    setStatus('');
  }
}

form.addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); });
for (const b of document.querySelectorAll('button.try')) b.addEventListener('click', () => ask(b.textContent));
$('#stop').addEventListener('click', () => { if (synth) synth.cancel(); setStatus(''); });

// ---- voice in ----
let recognizer = null;
if (!Recognition) {
  mic.disabled = true;
  mic.title = 'Speech recognition is not available in this browser (works in Chrome and Edge)';
} else {
  recognizer = new Recognition();
  recognizer.lang = 'en-US';
  recognizer.interimResults = true;
  recognizer.onstart = () => { mic.setAttribute('aria-pressed', 'true'); setStatus('Listening…'); };
  recognizer.onresult = (ev) => {
    const text = [...ev.results].map((r) => r[0].transcript).join(' ');
    input.value = text;
    if (ev.results[ev.results.length - 1].isFinal) ask(text, true);
  };
  recognizer.onerror = (ev) => setStatus(`Microphone: ${ev.error}`);
  recognizer.onend = () => { mic.setAttribute('aria-pressed', 'false'); if (status.textContent === 'Listening…') setStatus(''); };
  mic.addEventListener('click', () => {
    if (mic.getAttribute('aria-pressed') === 'true') { recognizer.stop(); return; }
    if (synth) synth.cancel();
    recognizer.start();
  });
}

if (synth) {
  loadVoices();
  synth.addEventListener('voiceschanged', loadVoices);
} else {
  speakToggle.checked = false;
  speakToggle.disabled = true;
}

// Exposed for end-to-end tests: lets a test observe what would be spoken without audio hardware.
window.qzAssistant = { ask, spoken: [] };
if (synth) {
  const original = synth.speak.bind(synth);
  synth.speak = (u) => { window.qzAssistant.spoken.push(u.text); return original(u); };
}
