# Team profiles: how the system follows a suite's own conventions

A team plugin ships `<harness>/<team>/qz-ta-profile.json`; it is deep-merged over the plugin defaults. What a profile sets:

- `xray.keyPattern`, `xray.project` — key format in test titles.
- `tags` per level (smoke/regression), `projects` per level (Playwright project names).
- `suite.*Globs` — where fixtures, page objects, flows, services, request objects and enums live (the step library).
- `scaffold` — title format, spec folder and file name per level, imports, request fixture, validation status, whether to emit the team test plan.
- `specLint` — title pattern, hard-wait patterns, import rules per folder, folders where locators must stay in page objects.
- `design.authChecks`, `design.apiFirstPattern` — authorisation checks and what counts as logic (API level).
- `enrich` — precondition and cleanup wording in the team's terms.
- `data` — domain generators (for example an air waybill prefix, station lists), scenario-file folder.
- `impact.map` — which application paths map to which specs, tags or words.
- `report.brand` — dashboard colours and font.
- `workspace.repos` — repositories that must sit next to `.kiro` (checked by `doctor`).
