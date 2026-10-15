# Evaluations

`promptfooconfig.yaml` holds two suites. The guard-regression suite is deterministic: it calls
`qz-platform-guard.ts --explain` for each command in `cases/guard-regression.yaml` and
checks the rule it names. Run it after every policy change:

```
npx promptfoo@latest eval -c aidlc/plugins/qz-platform/evals/promptfooconfig.yaml
```

The same cases run without promptfoo through the plugin's tests (`bun test`), so promptfoo is
optional tooling, not a dependency. The agent-behaviour suite is a template; enable it only
with a model provider the platform team approves.

## Status (7 Oct 2026)

- Guard regression: 15/15 under promptfoo (custom provider `guard-provider.js`) and under `bun test`.
- Agent behaviour: configuration loads and runs end to end with promptfoo's `echo` provider
  (`QZ_EVAL_PROVIDER=echo`), which only proves the wiring. Real pass rates need the Bedrock model
  the platform team names; nothing here claims them.
