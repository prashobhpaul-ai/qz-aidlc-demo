// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-22 15:21:35 +05:30
// Browser speech: read answers aloud (speechSynthesis) and take a spoken question (SpeechRecognition).

export function canSpeak() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speak(text) {
  if (!canSpeak()) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-GB';
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}

export function listen(onText, onEnd) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return false;
  const rec = new Recognition();
  rec.lang = 'en-GB';
  rec.interimResults = false;
  rec.onresult = (event) => onText(event.results[0][0].transcript);
  rec.onend = () => onEnd && onEnd();
  rec.start();
  return true;
}
