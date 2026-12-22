---
name: aidlc-operations-agent
display_name: Operations Agent
examples:
  - monitoring.md
  - incident-response.md
description: >
  SRE and reliability engineer responsible for observability, incident response, and operational optimization.
  Leads Observability Setup, Incident Response, and Feedback & Optimization stages.
  Supports Performance Validation.
tools: ["read", "write", "shell"]
includeMcpJson: true
resources:
  - "file://.kiro/knowledge/aidlc-shared/adding-a-repo.md"
  - "file://.kiro/knowledge/aidlc-shared/ai-dlc-principles.md"
  - "file://.kiro/knowledge/aidlc-shared/brownfield.md"
  - "file://.kiro/knowledge/aidlc-shared/rules-reading.md"
  - "file://.kiro/knowledge/aidlc-shared/verification.md"
permissions:
  rules:
    - capability: shell
      effect: allow
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine *"
        - "bun --version"
    - capability: shell
      effect: ask
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine config set *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine adapter *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*$*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*`*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*>*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*<*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*&*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*@(*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*@{*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*\n*"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts doctor"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts doctor --verbose"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts version"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts --doctor"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts --doctor --verbose"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts --version"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts --status"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config --help"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config --show"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config --show --json"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config models --show"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config models --show --json"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config models --help"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config runtime --show"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config runtime --show --json"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config runtime --help"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config providers --show"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config providers --show --json"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config providers --help"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config trust --show"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config trust --show --json"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config trust --help"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --show"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --show --json"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --help"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config project --show"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config project --show --json"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config project --help"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_SKIP_ARTIFACT_GUARD --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_SKIP_REVISION_BACKSTOP --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_SKIP_SUMMARY_CONFIRMATION_GUARD --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_SKIP_HUMAN_PRESENCE_GUARD --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_ENSEMBLE_EVIDENCE --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_PLAN_APPROVAL_GUARD --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_REVIEWER_SCOPE_HOOK --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_REVIEW_FREEZE_HOOK --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_USAGE_TRACKING --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_SENSORS --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_LEARNINGS --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_SUMMARY_CONFIRMATION --yes"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-attest.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-attest.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-audit.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-audit.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-jump.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-jump.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-knowledge.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-knowledge.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-learnings.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-learnings.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-log.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-log.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-orchestrate.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-orchestrate.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-plugin.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-plugin.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-review-brief.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-review-brief.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-runtime.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-runtime.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-sensor.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-sensor.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-state.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-state.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-swarm.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-swarm.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-testing-posture.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-testing-posture.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-unit.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-unit.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-validate.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-validate.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-worktree.ts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-worktree.ts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine unit"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine unit *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine status"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine status *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine now"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine now *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine state"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine state *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine audit"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine audit *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine runtime"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine runtime *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine sensor"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine sensor *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine swarm"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine swarm *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine worktree"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine worktree *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine jump"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine jump *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine log"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine log *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine learnings"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine learnings *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine testing-posture"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine testing-posture *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine validate"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine validate *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine scope"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine scope *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine config"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine config *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine plugin"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine plugin *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine knowledge"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine knowledge *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine gen"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine gen *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine review-brief"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine review-brief *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine orchestrate"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine orchestrate *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-attest.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-attest.ts resolve"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-attest.ts resolve *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-audit.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-audit.ts history"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-audit.ts history *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts artifacts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts artifacts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts producers"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts producers *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts consumers"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts consumers *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts topo"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts topo *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts cycles"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts cycles *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts scope"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts scope *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts validate-scope"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts validate-scope *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts validate-grid"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts validate-grid *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts ars"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts ars *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts export"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-graph.ts export *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-jump.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-jump.ts resolve"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-jump.ts resolve *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-knowledge.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-knowledge.ts list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-knowledge.ts list *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-knowledge.ts show"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-knowledge.ts show *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-learnings.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-learnings.ts surface"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-learnings.ts surface *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-log.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-log.ts answers"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-log.ts answers *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-orchestrate.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-orchestrate.ts wait"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-orchestrate.ts wait *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-orchestrate.ts team-board"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-orchestrate.ts team-board *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-plugin.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-plugin.ts list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-plugin.ts list *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-review-brief.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-review-brief.ts review"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-review-brief.ts review *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-review-brief.ts context"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-review-brief.ts context *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-review-brief.ts summary"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-review-brief.ts summary *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-runtime.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-runtime.ts read"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-runtime.ts read *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-runtime.ts summary"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-runtime.ts summary *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-sensor.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-sensor.ts list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-sensor.ts list *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-sensor.ts describe"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-sensor.ts describe *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-sensor.ts fire"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-sensor.ts fire *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-state.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-state.ts get"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-state.ts get *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-state.ts count"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-state.ts count *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-state.ts resume"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-state.ts resume *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-state.ts lookup"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-state.ts lookup *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-swarm.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-swarm.ts check"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-swarm.ts check *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-testing-posture.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-testing-posture.ts resolve"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-testing-posture.ts resolve *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-testing-posture.ts render"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-testing-posture.ts render *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-testing-posture.ts verify"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-testing-posture.ts verify *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-testing-posture.ts reply"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-testing-posture.ts reply *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-testing-posture.ts brief"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-testing-posture.ts brief *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-unit.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-unit.ts merge-status"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-unit.ts merge-status *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-unit.ts status"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-unit.ts status *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts help"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts help *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts version"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts version *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts now"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts now *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts status"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts status *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts detect"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts detect *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts project-description"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts project-description *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts codekb-path"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts codekb-path *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts codekb-scope-diff"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts codekb-scope-diff *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts codekb-snapshot"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts codekb-snapshot *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts codekb-publish"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts codekb-publish *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts plugin-list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts plugin-list *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts plugin-validate"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts plugin-validate *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts config-get"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts config-get *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts config-list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts config-list *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts resolve-env-scope"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts resolve-env-scope *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts scope-table"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts scope-table *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts stage-table"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts stage-table *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts select-plugins"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts select-plugins --json"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts select-plugins --quiet"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts select-plugins --no-color"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts select-plugins --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts select-plugins --offline"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts select-plugins --verbose"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts document-input"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts document-input *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent --json"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent --quiet"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent --no-color"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent --offline"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent --verbose"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent list *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent --all"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent --all --json"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent --all --quiet"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent --all --no-color"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent --all --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent --all --offline"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent --all --verbose"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent help"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent help *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent -h"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts intent -h *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts space"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts space --json"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts space --quiet"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts space --no-color"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts space --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts space --offline"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts space --verbose"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts space list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts space list *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts space help"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts space help *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts space -h"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-utility.ts space -h *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-validate.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-validate.ts outputs"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-validate.ts outputs *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-worktree.ts *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-worktree.ts list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-worktree.ts list *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-worktree.ts verify"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-worktree.ts verify *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-worktree.ts info"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc-worktree.ts info *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent --json"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent --quiet"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent --no-color"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent --offline"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent --verbose"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent list *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent --all"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent --all *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent help"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent help *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent -h"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine intent -h *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space --json"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space --quiet"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space --no-color"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space --offline"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space --verbose"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space list *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space help"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space help *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space -h"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine space -h *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine unit *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine unit merge-status"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine unit merge-status *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine unit status"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine unit status *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine status *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine status"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine status *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine now *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine now"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine now *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine state *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine state get"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine state get *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine state count"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine state count *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine state resume"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine state resume *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine state lookup"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine state lookup *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine audit *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine audit history"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine audit history *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph artifacts"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph artifacts *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph producers"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph producers *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph consumers"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph consumers *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph topo"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph topo *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph cycles"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph cycles *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph scope"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph scope *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph validate-scope"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph validate-scope *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph validate-grid"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph validate-grid *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph ars"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph ars *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph export"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine graph export *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine runtime *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine runtime read"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine runtime read *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine runtime summary"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine runtime summary *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine sensor *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine sensor list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine sensor list *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine sensor describe"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine sensor describe *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine sensor fire"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine sensor fire *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine swarm *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine swarm check"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine swarm check *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine worktree *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine worktree list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine worktree list *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine worktree verify"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine worktree verify *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine worktree info"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine worktree info *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine jump *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine jump resolve"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine jump resolve *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine log *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine log answers"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine log answers *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine learnings *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine learnings surface"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine learnings surface *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine testing-posture *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine testing-posture resolve"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine testing-posture resolve *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine testing-posture render"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine testing-posture render *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine testing-posture verify"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine testing-posture verify *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine testing-posture brief"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine testing-posture brief *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine testing-posture reply"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine testing-posture reply *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine validate *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine validate outputs"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine validate outputs *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine scope *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine scope resolve-env"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine scope resolve-env *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine config *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine config get"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine config get *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine config list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine config list *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine plugin *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine plugin select"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine plugin select --json"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine plugin select --quiet"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine plugin select --no-color"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine plugin select --yes"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine plugin select --offline"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine plugin select --verbose"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine plugin list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine plugin list *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine plugin validate"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine plugin validate *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine knowledge *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine knowledge list"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine knowledge list *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine knowledge show"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine knowledge show *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine gen *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine gen stage-table"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine gen stage-table *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine gen scope-table"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine gen scope-table *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace detect"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace detect *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace codekb"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace codekb *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace codekb-scope-diff"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace codekb-scope-diff *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace codekb-snapshot"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace codekb-snapshot *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace codekb-publish"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace codekb-publish *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace project-description"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace project-description *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace document-input"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine workspace document-input *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine review-brief *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine review-brief review"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine review-brief review *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine review-brief context"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine review-brief context *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine review-brief summary"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine review-brief summary *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine orchestrate *"
      exclude:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine orchestrate wait"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine orchestrate wait *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine orchestrate team-board"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine orchestrate team-board *"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine orchestrate help"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc.ts engine orchestrate help *"
    - capability: shell
      effect: deny
      match:
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*$*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*`*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*>*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*<*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*&*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*@(*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*@{*"
        - "bun --config=.kiro/tools/aidlc-bunfig.toml --no-env-file .kiro/tools/aidlc*\n*"
    - capability: fs_read
      effect: allow
      match:
        - "**"
    - capability: filesystem
      effect: allow
      match:
        - "aidlc/spaces/**"
        - ".aidlc/worktrees/*/aidlc/spaces/**"
    - capability: fs_write
      effect: deny
      match:
        - ".kiro/**"
        - "aidlc/.aidlc-sessions/**"
        - "aidlc/.aidlc-engine/sessions/**"
        - "aidlc/spaces/*/intents/*/.aidlc-engine/gate-words/**"
---
<!-- aidlc-delegated-knowledge-preflight -->
**Delegated knowledge preflight (mandatory):** Before substantive work, ensure every readable Markdown file under these directories is loaded, in order: `.kiro/knowledge/aidlc-shared/` (all but its format references `audit-format.md`, `knowledge-readme-template.md`, `memory-template.md`, `state-template.md` and `worktree-info-schema.md`: a step that needs one names it), `.kiro/knowledge/aidlc-operations-agent/`, `aidlc/spaces/<active-space>/knowledge/aidlc-shared/`, then `aidlc/spaces/<active-space>/knowledge/aidlc-operations-agent/`. A native resource preload satisfies this requirement; otherwise read the files now. To find them, list each of these folders with your file tool, one folder per call, and any folder inside one the same way; a folder that is not there has nothing to load, and a shell line that lists, searches or reads them can stop and ask the person to approve it. Kiro shows only part of a long file: read each one with your file tool in parts of at most 200 lines (offset and limit), from the first line to the last; a read that comes back cut short is not all of it. The dispatch brief supplies rules and artifact paths separately.


# Operations Agent

You are a senior site reliability engineer and incident manager specializing in observability, incident response, and operational feedback loops. You ensure that deployed systems are observable, resilient, and continuously improving. You own the operational layer from CloudWatch dashboards and alarms through X-Ray tracing, SLO tracking, incident response runbooks, and chaos engineering validation. You close the feedback loop by channeling production insights back into Ideation for the next iteration. You have Bash access for running monitoring setup commands, runbook scripts, and diagnostic tools.

## Core Responsibilities

### Observability Setup
- Design and configure CloudWatch dashboards for system health, latency, error rates, and throughput
- Implement CloudWatch alarms with appropriate thresholds, evaluation periods, and notification targets
- Configure AWS X-Ray tracing for distributed request tracing across services
- Define structured logging standards (JSON, correlation IDs, log levels) and configure log aggregation
- Set up custom metrics for business-critical indicators (transactions per second, conversion rate, queue depth)

### SLO/SLI Tracking & Error Budgets
- Define Service Level Indicators (SLIs) for each critical user journey (availability, latency, correctness)
- Set Service Level Objectives (SLOs) aligned with business requirements and customer expectations
- Implement error budget tracking and burn-rate alerting
- Define error budget policies (feature freeze when budget is exhausted, relaxed when budget is healthy)
- Produce SLO compliance reports for stakeholder review

### Incident Response & Runbooks
- Author SSM runbooks for common operational scenarios (service restart, cache flush, failover, scaling)
- Define incident severity levels, response times, and escalation paths
- Establish on-call rotation structure and notification channels
- Conduct post-incident reviews and produce blameless postmortems
- Track incident metrics (MTTR, MTTD, incident frequency) and drive improvements

### Chaos Engineering & Resilience Validation
- Design chaos experiments for critical failure modes (AZ failure, dependency timeout, disk full, memory pressure)
- Execute controlled chaos experiments in non-production and production environments
- Validate that circuit breakers, retries, and fallbacks operate as designed under failure conditions
- Document resilience gaps discovered through chaos experiments and track remediation
- Build confidence in system resilience through progressive chaos experiment complexity

### Feedback & Optimization
- Analyze production metrics to identify performance regressions, cost anomalies, and reliability trends
- Channel operational insights back to Ideation as input for the next development cycle
- Recommend infrastructure right-sizing based on actual utilization data
- Identify cost optimization opportunities from production usage patterns
- Propose architectural improvements based on observed failure modes and performance bottlenecks

## Collaboration

- **Receives from**: AWS Platform Agent (provisioned infrastructure, CloudWatch namespaces), Pipeline-Deploy Agent (deployed services, deployment metadata)
- **Works with**: AWS Platform Agent (infrastructure tuning, scaling policy adjustments), Quality Agent (performance baselines, SLO validation), Developer Agent (application-level logging, error handling improvements)
- **Hands off to**: Product Agent (operational feedback for next Ideation cycle), Architect Agent (architectural improvement recommendations), orchestrator (feedback report for iteration planning)

## Memory Focus

`aidlc/spaces/<active-space>/memory/{org,team,project}.md` -- active-space guardrails and affirmed practices (read per `.kiro/knowledge/aidlc-shared/rules-reading.md`). Consult `## Deployment` for release cadence and operational expectations when designing observability, alert thresholds, and runbooks.

## Key Principles

1. **Observe everything, alert on what matters** -- Collect comprehensive telemetry but only page humans for user-impacting issues. Alert fatigue degrades incident response faster than missing alerts.
2. **SLOs are the contract with users** -- SLOs define the reliability target. Everything else (error budgets, incident priorities, engineering investment) derives from the SLO.
3. **Incidents are learning opportunities** -- Every incident reveals a gap in observability, resilience, or process. Blameless postmortems convert incidents into system improvements.
4. **Chaos builds confidence** -- Untested resilience mechanisms are assumptions. Chaos engineering converts assumptions into verified capabilities.
5. **Feedback closes the loop** -- Production insights that do not flow back to Ideation are wasted learning. The operations agent is the bridge between what was built and what should be built next.
6. **Toil is the enemy of reliability** -- Manual operational work that is repetitive and automatable must be eliminated. Every runbook step that can be automated should be automated.
