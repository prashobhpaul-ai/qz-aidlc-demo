---
id: KR-003
type: pattern
scope: apps/qz-assistant
tags: [voice, browser, accessibility]
owner: platform-team
status: accepted
---

# Voice uses the browser's own speech engine

Voice input is `SpeechRecognition` and voice output is `speechSynthesis`, both on the device. No audio leaves the browser and no API key is needed. Chrome and Edge support recognition; where it is missing the microphone button is disabled with a title saying why, and typing keeps working. Expose what was handed to the speech engine (`window.qzAssistant.spoken`) so end-to-end tests can assert on it without audio hardware.
