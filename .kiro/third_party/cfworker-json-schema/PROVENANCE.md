# @cfworker/json-schema 4.1.1 (vendored)

- Source: https://github.com/cfworker/cfworker (packages/json-schema), npm `@cfworker/json-schema@4.1.1`
- Licence: MIT (LICENSE beside this file)
- Why vendored: zero dependencies, no `eval`/`new Function`, JSON Schema 2020-12, runs under Bun with no network at install or run time.
- What changed: nothing. Type-declaration files dropped; `src/*.ts` copied as-is.
- Used by: `tools/qz-platform-validate.ts` (contract validation for every plugin).
