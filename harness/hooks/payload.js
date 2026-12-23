'use strict';

// Reads the context Claude Code hands a command hook: JSON on stdin, then the stream closes. A safety limit ends a read
// on a stream that never closes.

async function readPayload(timeoutMs = 10000) {
  if (process.stdin.isTTY) return {};
  const text = await new Promise((resolve) => {
    let buf = '';
    const t = setTimeout(() => resolve(buf), timeoutMs);
    const end = () => { clearTimeout(t); resolve(buf); };
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (d) => { buf += d; });
    process.stdin.on('end', end);
    process.stdin.on('error', end);
  });
  return text.trim() ? JSON.parse(text) : {};
}

module.exports = { readPayload };
