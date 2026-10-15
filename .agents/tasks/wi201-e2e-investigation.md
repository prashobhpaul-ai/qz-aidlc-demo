# WI-201 e2e failure investigation (read-only diagnosis)

Run: `WI-201-202610151902` · Trace `WI-201:367c0d9b`
Scope: diagnose why 5 Playwright e2e tests failed and why that blocked `node demo/prep.js`. No files were modified.

## Summary answer

All 5 failing tests are in the single `ui` Playwright project (`apps/qz-assistant/e2e/tests/ui/assistant.ui.spec.ts`). Every one of them fails with the **identical** error before any test logic runs:

```
Error: browserType.launch: Executable doesn't exist at
C:\Users\Prashobh\AppData\Local\ms-playwright\chromium_headless_shell-1248\chrome-headless-shell-win64\chrome-headless-shell.exe
```

This is a **100% environmental / configuration failure, not a product or test-logic defect**. Playwright tried to launch its own bundled Chromium "headless shell", which was never downloaded on this Windows machine. The `api` project — which needs no browser — passed all 4 of its tests, and all 5 `ui` failures are the same browser-launch error, so no UI assertion, selector, or timeout was ever reached.

A key mismatch underlies this: the demo premise (comment in `demo/prep.js`) says the suite "uses the laptop's Microsoft Edge", but **nothing in the Playwright config actually selects Edge**. Microsoft Edge *is* installed and launchable on this machine (v155.0.4283.45), but the config never points Playwright at it, so Playwright falls back to a bundled browser that isn't present.

Blocker chain: 5 e2e failures → `test-run` stage records failures → `compliance` stage fails `required stages done: missing: test-run` → that throw aborts `reference-run.js` before its final preflight → `node demo/prep.js` never completes.

## The 5 failing tests (by name)

Source: `results/WI-201-202610151902/reports/playwright-report.json` (`stats`: expected 4, unexpected 5, flaky 0). All in project `ui`, file `ui/assistant.ui.spec.ts`:

1. **AC1 typed question shows an answer with sources** `@uiSmoke` — spec line 5
2. **AC2 unknown question shows the honest reply without sources** `@uiRegression` — line 11
3. **AC4 reply is handed to speech synthesis and Stop silences it** `@uiRegression` — line 17
4. **AC5 a spoken question is submitted and the reply is spoken back** `@uiRegression` — line 25
5. **AC6 microphone state matches browser support** `@uiRegression` — line 31

(The full titles are prefixed `WI-201 | Assistant - ...`. The one `ui` test NOT present as failing is because the file defines exactly these 5 UI tests; the 4 passing tests all live in the `api` project, `api/chat.api.spec.ts`: AC1 sources, AC2 unknown, AC3 one-char reject, AC7 transcript.)

## Failure reason for each

Identical for all 5 — `browserType.launch` fails because the executable at the bundled-Chromium path does not exist, with Playwright's "Please run `npx playwright install`" banner. Each result has `duration` of 3–12 ms and `status: "failed"` / `"unexpected"`, i.e. the worker died at browser launch, before navigation or any `expect`. Evidence: each test's `results[].error.message` in `playwright-report.json`, plus per-test `error-context.md` attachments under `apps/qz-assistant/test-results/ui-assistant.ui-*`.

The harness's own triage reached the same conclusion — `results/WI-201-202610151902/reports/run-insights.md`:

> Failure clusters: signature `environment:bd5a2ca95f`, class **environment**, 5 tests, "environment: service or host unreachable — not a product or test defect until it is reachable". Flaky: None.

## Environmental vs product/test defect — classification

| # | Test | Class | Why |
|---|------|-------|-----|
| 1 | AC1 typed answer w/ sources | Environment | browser launch failed; test body never ran |
| 2 | AC2 honest reply no sources | Environment | same launch error |
| 3 | AC4 speech synthesis + Stop | Environment | same launch error |
| 4 | AC5 spoken question/reply | Environment | same launch error |
| 5 | AC6 mic state vs support | Environment | same launch error |

All 5 are **environmental/configuration**. There is no evidence of a product bug or a flaky/assertion defect: the API-level behaviour the UI tests mirror all passed in the `api` project (AC1/AC2 logic verified there), and no UI assertion executed.

## Is Microsoft Edge actually installed and launchable? — yes, but unused

- Edge present: `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`, ProductVersion **155.0.4283.45** (verified this session).
- Playwright bundled-browser cache: **`%LOCALAPPDATA%\ms-playwright` does not exist** — no Playwright-managed browser was ever installed on this machine (consistent with `prep.js`, which only runs `npx playwright install chromium` on non-Windows).

How the browser channel is selected — `apps/qz-assistant/playwright.config.ts`:

```ts
use: {
  baseURL: process.env.BASE_URL ?? 'http://localhost:3200',
  permissions: ['microphone'],
  // Reuse a Chromium already on the machine (set PW_CHROMIUM_PATH); otherwise Playwright's own.
  launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
},
projects: [
  { name: 'api', testMatch: /api\/.*\.spec\.ts/ },
  { name: 'ui',  testMatch: /ui\/.*\.spec\.ts/ },
],
```

The decisive points:
- **No `channel: 'msedge'`** anywhere. Playwright is never told to use the installed Edge. The `prep.js` comment ("the suite uses the laptop's Microsoft Edge") does not match the config.
- Edge is only used **if** the `PW_CHROMIUM_PATH` environment variable is set (pointing `executablePath` at an existing browser binary). In this run it was unset (empty `launchOptions: {}`), so Playwright defaulted to its own bundled Chromium headless shell — which isn't installed → the launch error.
- The `ui` project runs headless by default and there is no `headless`/display concern here; the failure is purely "no browser binary", not a display/headless problem.
- Note the config `baseURL` default is `http://localhost:3200`, while the run's resolved config shows `http://localhost:3299` (set via `BASE_URL`). Irrelevant to these failures since launch never succeeded, but worth knowing when the browser issue is resolved.

## Blocker chain (why `node demo/prep.js` doesn't finish)

- `results/WI-201-202610151902/reports/test-run.md`: Unit and API (node:test) 21/21, 95.3% coverage; **End to end (Playwright) 4 passed, 5 failed**. (Minor reporting quirk: the stage's own footer prints "No failures" even though the table lists 5 e2e failures — the e2e result is tracked in `playwright-report.json`.)
- `results/WI-201-202610151902/reports/compliance.md`: 3 checks PASS, then **`FAIL required stages done: missing: test-run`**. Because `test-run` had failures it is not counted "done", so `compliance` fails and throws, aborting `reference-run.js` before the final preflight step in `demo/prep.js`.

So the e2e browser-launch failure is the single root blocker. Fix the browser availability and the whole chain clears (unit/API and coverage already pass; compliance's other 6/6 platform checks already pass).

## What it would take to get a clean e2e run — options (NOT applied)

These are findings only; nothing was changed.

1. **Point Playwright at the installed Edge (no download, matches the demo's stated intent).** Easiest alignment with the `prep.js` comment. Two ways:
   - Set the env var the config already honours before running the suite:
     `PW_CHROMIUM_PATH="C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"`.
     This makes `launchOptions.executablePath` resolve to Edge, no `ms-playwright` download needed.
   - Or add `channel: 'msedge'` to `use` in `playwright.config.ts` so Playwright drives the installed Edge directly. (Config change — out of scope to apply here.)

2. **Install the Playwright-bundled browser for Windows** (what the error banner suggests): run `npx playwright install chromium` (or `chrome`/`msedge`) in `apps/qz-assistant`. This populates `%LOCALAPPDATA%\ms-playwright`. Heavier (downloads a browser) and diverges from the "use the laptop's Edge, no download on Windows" demo intent; note `prep.js` deliberately skips this on `win32`.

3. **Make the harness/demo set the browser automatically on Windows.** Since `prep.js` already knows it's Windows and intends to use Edge, the durable fix is for the Windows path to either export `PW_CHROMIUM_PATH` to the detected Edge or add the `msedge` channel, instead of the current no-op `launchOptions: {}`. (Design recommendation; not applied.)

Recommended: option 1 (env var or `channel: 'msedge'`) — it honours the demo's "use the laptop's Edge" intent, needs no download, and Edge 155 is confirmed installed and launchable. After the browser is available, re-running the suite should turn the 5 `ui` tests green (they test behaviour already independently verified by the passing `api` project), which clears `test-run`, unblocks `compliance`, and lets `node demo/prep.js` reach preflight.

## Evidence index (files read)

- `demo/prep.js` — Windows skips `playwright install`; comment claims Edge is used.
- `apps/qz-assistant/playwright.config.ts` — browser selection logic (no Edge channel; `PW_CHROMIUM_PATH` opt-in).
- `apps/qz-assistant/e2e/tests/ui/assistant.ui.spec.ts` — the 5 UI tests.
- `apps/qz-assistant/e2e/tests/api/chat.api.spec.ts` — the 4 passing API tests (from report).
- `apps/qz-assistant/e2e/fixtures/appFixtures.ts` — `assistantPage` fixture (opens the page on launch; never reached).
- `results/WI-201-202610151902/reports/playwright-report.json` — per-test errors, stats (4 expected / 5 unexpected).
- `results/WI-201-202610151902/reports/run-insights.md` — environment-class failure cluster.
- `results/WI-201-202610151902/reports/test-run.md` — suite totals.
- `results/WI-201-202610151902/reports/compliance.md` — `FAIL required stages done: missing: test-run`.
- Machine checks: Edge present at `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` v155.0.4283.45; `%LOCALAPPDATA%\ms-playwright` absent.
