'use strict';

// Reads the context Kiro hands a command hook. Kiro IDE 1.x writes JSON to stdin and closes it:
//   { session_id, hook_event_name, cwd, tool_name, tool_input, tool_response, prompt }
// Older builds (0.12) passed camelCase JSON in the USER_PROMPT environment variable and never closed stdin, so that
// channel is checked first. A safety limit ends a read on a channel that never closes.

async function readPayload(timeoutMs = 20000) {
  const legacy = process.env.USER_PROMPT || '';
  if (legacy.trim()) { try { return JSON.parse(legacy); } catch { return { prompt: legacy }; } }
  if (process.stdin.isTTY) return {};
  const text = await new Promise((resolve) => {
    let buf = '';
    const t = setTimeout(() => resolve(buf), timeoutMs);
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (d) => { buf += d; });
    process.stdin.on('end', () => { clearTimeout(t); resolve(buf); });
    process.stdin.on('error', () => { clearTimeout(t); resolve(buf); });
  });
  if (!text.trim()) return {};
  try { return JSON.parse(text); } catch { return { raw: text }; }
}

module.exports = { readPayload };
