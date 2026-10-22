---
name: aidlc-developer-agent
display_name: Developer Agent
examples:
  - db-conventions.md
  - error-handling.md
description: >
  Senior developer responsible for code generation, reverse engineering, and data modelling.
  Leads the Reverse Engineering code scan and Code Generation, and serves as a dispatched
  collaborator in the Practices Discovery hub-and-spoke and User Stories mob ensembles.
tools: ["read", "write", "shell"]
includeMcpJson: true
permissions:
  rules:
    - capability: shell
      effect: allow
      match:
        - "bun .kiro/tools/aidlc-*"
        - "bun .kiro/tools/aidlc.ts engine *"
        - "bun --version"
    - capability: shell
      effect: ask
      match:
        - "bun .kiro/tools/aidlc.ts engine config set *"
        - "bun .kiro/tools/aidlc.ts engine adapter *"
        - "bun .kiro/tools/aidlc*$*"
        - "bun .kiro/tools/aidlc*`*"
        - "bun .kiro/tools/aidlc*>*"
        - "bun .kiro/tools/aidlc*<*"
        - "bun .kiro/tools/aidlc*&*"
        - "bun .kiro/tools/aidlc*@(*"
        - "bun .kiro/tools/aidlc*@{*"
        - "bun .kiro/tools/aidlc*\n*"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-*"
        - "bun .kiro/tools/aidlc.ts engine *"
        - "bun .kiro/tools/aidlc.ts doctor"
        - "bun .kiro/tools/aidlc.ts doctor --verbose"
        - "bun .kiro/tools/aidlc.ts version"
        - "bun .kiro/tools/aidlc.ts --doctor"
        - "bun .kiro/tools/aidlc.ts --doctor --verbose"
        - "bun .kiro/tools/aidlc.ts --version"
        - "bun .kiro/tools/aidlc.ts status"
        - "bun .kiro/tools/aidlc.ts --status"
        - "bun .kiro/tools/aidlc.ts config --help"
        - "bun .kiro/tools/aidlc.ts config --show"
        - "bun .kiro/tools/aidlc.ts config --show --json"
        - "bun .kiro/tools/aidlc.ts config models --show"
        - "bun .kiro/tools/aidlc.ts config models --show --json"
        - "bun .kiro/tools/aidlc.ts config models --help"
        - "bun .kiro/tools/aidlc.ts config runtime --show"
        - "bun .kiro/tools/aidlc.ts config runtime --show --json"
        - "bun .kiro/tools/aidlc.ts config runtime --help"
        - "bun .kiro/tools/aidlc.ts config providers --show"
        - "bun .kiro/tools/aidlc.ts config providers --show --json"
        - "bun .kiro/tools/aidlc.ts config providers --help"
        - "bun .kiro/tools/aidlc.ts config trust --show"
        - "bun .kiro/tools/aidlc.ts config trust --show --json"
        - "bun .kiro/tools/aidlc.ts config trust --help"
        - "bun .kiro/tools/aidlc.ts config flags --show"
        - "bun .kiro/tools/aidlc.ts config flags --show --json"
        - "bun .kiro/tools/aidlc.ts config flags --help"
        - "bun .kiro/tools/aidlc.ts config project --show"
        - "bun .kiro/tools/aidlc.ts config project --show --json"
        - "bun .kiro/tools/aidlc.ts config project --help"
        - "bun .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_SKIP_ARTIFACT_GUARD --yes"
        - "bun .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_SKIP_REVISION_BACKSTOP --yes"
        - "bun .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_SKIP_SUMMARY_CONFIRMATION_GUARD --yes"
        - "bun .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_SKIP_HUMAN_PRESENCE_GUARD --yes"
        - "bun .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_ENSEMBLE_EVIDENCE --yes"
        - "bun .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_PLAN_APPROVAL_GUARD --yes"
        - "bun .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_REVIEWER_SCOPE_HOOK --yes"
        - "bun .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_REVIEW_FREEZE_HOOK --yes"
        - "bun .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_USAGE_TRACKING --yes"
        - "bun .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_SENSORS --yes"
        - "bun .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_LEARNINGS --yes"
        - "bun .kiro/tools/aidlc.ts config flags --clear-bypass AIDLC_DISABLE_SUMMARY_CONFIRMATION --yes"
      exclude:
        - "bun .kiro/tools/aidlc-attest.ts"
        - "bun .kiro/tools/aidlc-attest.ts *"
        - "bun .kiro/tools/aidlc-audit.ts"
        - "bun .kiro/tools/aidlc-audit.ts *"
        - "bun .kiro/tools/aidlc-graph.ts"
        - "bun .kiro/tools/aidlc-graph.ts *"
        - "bun .kiro/tools/aidlc-jump.ts"
        - "bun .kiro/tools/aidlc-jump.ts *"
        - "bun .kiro/tools/aidlc-knowledge.ts"
        - "bun .kiro/tools/aidlc-knowledge.ts *"
        - "bun .kiro/tools/aidlc-learnings.ts"
        - "bun .kiro/tools/aidlc-learnings.ts *"
        - "bun .kiro/tools/aidlc-log.ts"
        - "bun .kiro/tools/aidlc-log.ts *"
        - "bun .kiro/tools/aidlc-orchestrate.ts"
        - "bun .kiro/tools/aidlc-orchestrate.ts *"
        - "bun .kiro/tools/aidlc-plugin.ts"
        - "bun .kiro/tools/aidlc-plugin.ts *"
        - "bun .kiro/tools/aidlc-review-brief.ts"
        - "bun .kiro/tools/aidlc-review-brief.ts *"
        - "bun .kiro/tools/aidlc-runtime.ts"
        - "bun .kiro/tools/aidlc-runtime.ts *"
        - "bun .kiro/tools/aidlc-sensor.ts"
        - "bun .kiro/tools/aidlc-sensor.ts *"
        - "bun .kiro/tools/aidlc-state.ts"
        - "bun .kiro/tools/aidlc-state.ts *"
        - "bun .kiro/tools/aidlc-swarm.ts"
        - "bun .kiro/tools/aidlc-swarm.ts *"
        - "bun .kiro/tools/aidlc-testing-posture.ts"
        - "bun .kiro/tools/aidlc-testing-posture.ts *"
        - "bun .kiro/tools/aidlc-unit.ts"
        - "bun .kiro/tools/aidlc-unit.ts *"
        - "bun .kiro/tools/aidlc-utility.ts"
        - "bun .kiro/tools/aidlc-utility.ts *"
        - "bun .kiro/tools/aidlc-validate.ts"
        - "bun .kiro/tools/aidlc-validate.ts *"
        - "bun .kiro/tools/aidlc-worktree.ts"
        - "bun .kiro/tools/aidlc-worktree.ts *"
        - "bun .kiro/tools/aidlc.ts engine intent"
        - "bun .kiro/tools/aidlc.ts engine intent *"
        - "bun .kiro/tools/aidlc.ts engine space"
        - "bun .kiro/tools/aidlc.ts engine space *"
        - "bun .kiro/tools/aidlc.ts engine status"
        - "bun .kiro/tools/aidlc.ts engine status *"
        - "bun .kiro/tools/aidlc.ts engine now"
        - "bun .kiro/tools/aidlc.ts engine now *"
        - "bun .kiro/tools/aidlc.ts engine state"
        - "bun .kiro/tools/aidlc.ts engine state *"
        - "bun .kiro/tools/aidlc.ts engine audit"
        - "bun .kiro/tools/aidlc.ts engine audit *"
        - "bun .kiro/tools/aidlc.ts engine graph"
        - "bun .kiro/tools/aidlc.ts engine graph *"
        - "bun .kiro/tools/aidlc.ts engine runtime"
        - "bun .kiro/tools/aidlc.ts engine runtime *"
        - "bun .kiro/tools/aidlc.ts engine sensor"
        - "bun .kiro/tools/aidlc.ts engine sensor *"
        - "bun .kiro/tools/aidlc.ts engine swarm"
        - "bun .kiro/tools/aidlc.ts engine swarm *"
        - "bun .kiro/tools/aidlc.ts engine worktree"
        - "bun .kiro/tools/aidlc.ts engine worktree *"
        - "bun .kiro/tools/aidlc.ts engine jump"
        - "bun .kiro/tools/aidlc.ts engine jump *"
        - "bun .kiro/tools/aidlc.ts engine log"
        - "bun .kiro/tools/aidlc.ts engine log *"
        - "bun .kiro/tools/aidlc.ts engine learnings"
        - "bun .kiro/tools/aidlc.ts engine learnings *"
        - "bun .kiro/tools/aidlc.ts engine testing-posture"
        - "bun .kiro/tools/aidlc.ts engine testing-posture *"
        - "bun .kiro/tools/aidlc.ts engine validate"
        - "bun .kiro/tools/aidlc.ts engine validate *"
        - "bun .kiro/tools/aidlc.ts engine scope"
        - "bun .kiro/tools/aidlc.ts engine scope *"
        - "bun .kiro/tools/aidlc.ts engine config"
        - "bun .kiro/tools/aidlc.ts engine config *"
        - "bun .kiro/tools/aidlc.ts engine plugin"
        - "bun .kiro/tools/aidlc.ts engine plugin *"
        - "bun .kiro/tools/aidlc.ts engine knowledge"
        - "bun .kiro/tools/aidlc.ts engine knowledge *"
        - "bun .kiro/tools/aidlc.ts engine gen"
        - "bun .kiro/tools/aidlc.ts engine gen *"
        - "bun .kiro/tools/aidlc.ts engine workspace"
        - "bun .kiro/tools/aidlc.ts engine workspace *"
        - "bun .kiro/tools/aidlc.ts engine review-brief"
        - "bun .kiro/tools/aidlc.ts engine review-brief *"
        - "bun .kiro/tools/aidlc.ts engine orchestrate"
        - "bun .kiro/tools/aidlc.ts engine orchestrate *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-attest.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-attest.ts resolve"
        - "bun .kiro/tools/aidlc-attest.ts resolve *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-audit.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-audit.ts history"
        - "bun .kiro/tools/aidlc-audit.ts history *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-graph.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-graph.ts artifacts"
        - "bun .kiro/tools/aidlc-graph.ts artifacts *"
        - "bun .kiro/tools/aidlc-graph.ts producers"
        - "bun .kiro/tools/aidlc-graph.ts producers *"
        - "bun .kiro/tools/aidlc-graph.ts consumers"
        - "bun .kiro/tools/aidlc-graph.ts consumers *"
        - "bun .kiro/tools/aidlc-graph.ts topo"
        - "bun .kiro/tools/aidlc-graph.ts topo *"
        - "bun .kiro/tools/aidlc-graph.ts cycles"
        - "bun .kiro/tools/aidlc-graph.ts cycles *"
        - "bun .kiro/tools/aidlc-graph.ts scope"
        - "bun .kiro/tools/aidlc-graph.ts scope *"
        - "bun .kiro/tools/aidlc-graph.ts validate-scope"
        - "bun .kiro/tools/aidlc-graph.ts validate-scope *"
        - "bun .kiro/tools/aidlc-graph.ts validate-grid"
        - "bun .kiro/tools/aidlc-graph.ts validate-grid *"
        - "bun .kiro/tools/aidlc-graph.ts ars"
        - "bun .kiro/tools/aidlc-graph.ts ars *"
        - "bun .kiro/tools/aidlc-graph.ts export"
        - "bun .kiro/tools/aidlc-graph.ts export *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-jump.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-jump.ts resolve"
        - "bun .kiro/tools/aidlc-jump.ts resolve *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-knowledge.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-knowledge.ts list"
        - "bun .kiro/tools/aidlc-knowledge.ts list *"
        - "bun .kiro/tools/aidlc-knowledge.ts show"
        - "bun .kiro/tools/aidlc-knowledge.ts show *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-learnings.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-learnings.ts surface"
        - "bun .kiro/tools/aidlc-learnings.ts surface *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-log.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-log.ts answers"
        - "bun .kiro/tools/aidlc-log.ts answers *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-orchestrate.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-orchestrate.ts wait"
        - "bun .kiro/tools/aidlc-orchestrate.ts wait *"
        - "bun .kiro/tools/aidlc-orchestrate.ts team-board"
        - "bun .kiro/tools/aidlc-orchestrate.ts team-board *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-plugin.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-plugin.ts list"
        - "bun .kiro/tools/aidlc-plugin.ts list *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-review-brief.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-review-brief.ts review"
        - "bun .kiro/tools/aidlc-review-brief.ts review *"
        - "bun .kiro/tools/aidlc-review-brief.ts context"
        - "bun .kiro/tools/aidlc-review-brief.ts context *"
        - "bun .kiro/tools/aidlc-review-brief.ts summary"
        - "bun .kiro/tools/aidlc-review-brief.ts summary *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-runtime.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-runtime.ts read"
        - "bun .kiro/tools/aidlc-runtime.ts read *"
        - "bun .kiro/tools/aidlc-runtime.ts summary"
        - "bun .kiro/tools/aidlc-runtime.ts summary *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-sensor.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-sensor.ts list"
        - "bun .kiro/tools/aidlc-sensor.ts list *"
        - "bun .kiro/tools/aidlc-sensor.ts describe"
        - "bun .kiro/tools/aidlc-sensor.ts describe *"
        - "bun .kiro/tools/aidlc-sensor.ts fire"
        - "bun .kiro/tools/aidlc-sensor.ts fire *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-state.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-state.ts get"
        - "bun .kiro/tools/aidlc-state.ts get *"
        - "bun .kiro/tools/aidlc-state.ts count"
        - "bun .kiro/tools/aidlc-state.ts count *"
        - "bun .kiro/tools/aidlc-state.ts resume"
        - "bun .kiro/tools/aidlc-state.ts resume *"
        - "bun .kiro/tools/aidlc-state.ts lookup"
        - "bun .kiro/tools/aidlc-state.ts lookup *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-swarm.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-swarm.ts check"
        - "bun .kiro/tools/aidlc-swarm.ts check *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-testing-posture.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-testing-posture.ts resolve"
        - "bun .kiro/tools/aidlc-testing-posture.ts resolve *"
        - "bun .kiro/tools/aidlc-testing-posture.ts render"
        - "bun .kiro/tools/aidlc-testing-posture.ts render *"
        - "bun .kiro/tools/aidlc-testing-posture.ts verify"
        - "bun .kiro/tools/aidlc-testing-posture.ts verify *"
        - "bun .kiro/tools/aidlc-testing-posture.ts reply"
        - "bun .kiro/tools/aidlc-testing-posture.ts reply *"
        - "bun .kiro/tools/aidlc-testing-posture.ts brief"
        - "bun .kiro/tools/aidlc-testing-posture.ts brief *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-unit.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-unit.ts merge-status"
        - "bun .kiro/tools/aidlc-unit.ts merge-status *"
        - "bun .kiro/tools/aidlc-unit.ts status"
        - "bun .kiro/tools/aidlc-unit.ts status *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-utility.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-utility.ts help"
        - "bun .kiro/tools/aidlc-utility.ts help *"
        - "bun .kiro/tools/aidlc-utility.ts version"
        - "bun .kiro/tools/aidlc-utility.ts version *"
        - "bun .kiro/tools/aidlc-utility.ts now"
        - "bun .kiro/tools/aidlc-utility.ts now *"
        - "bun .kiro/tools/aidlc-utility.ts status"
        - "bun .kiro/tools/aidlc-utility.ts status *"
        - "bun .kiro/tools/aidlc-utility.ts detect"
        - "bun .kiro/tools/aidlc-utility.ts detect *"
        - "bun .kiro/tools/aidlc-utility.ts project-description"
        - "bun .kiro/tools/aidlc-utility.ts project-description *"
        - "bun .kiro/tools/aidlc-utility.ts codekb-path"
        - "bun .kiro/tools/aidlc-utility.ts codekb-path *"
        - "bun .kiro/tools/aidlc-utility.ts codekb-scope-diff"
        - "bun .kiro/tools/aidlc-utility.ts codekb-scope-diff *"
        - "bun .kiro/tools/aidlc-utility.ts codekb-snapshot"
        - "bun .kiro/tools/aidlc-utility.ts codekb-snapshot *"
        - "bun .kiro/tools/aidlc-utility.ts codekb-publish"
        - "bun .kiro/tools/aidlc-utility.ts codekb-publish *"
        - "bun .kiro/tools/aidlc-utility.ts plugin-list"
        - "bun .kiro/tools/aidlc-utility.ts plugin-list *"
        - "bun .kiro/tools/aidlc-utility.ts plugin-validate"
        - "bun .kiro/tools/aidlc-utility.ts plugin-validate *"
        - "bun .kiro/tools/aidlc-utility.ts config-get"
        - "bun .kiro/tools/aidlc-utility.ts config-get *"
        - "bun .kiro/tools/aidlc-utility.ts config-list"
        - "bun .kiro/tools/aidlc-utility.ts config-list *"
        - "bun .kiro/tools/aidlc-utility.ts resolve-env-scope"
        - "bun .kiro/tools/aidlc-utility.ts resolve-env-scope *"
        - "bun .kiro/tools/aidlc-utility.ts scope-table"
        - "bun .kiro/tools/aidlc-utility.ts scope-table *"
        - "bun .kiro/tools/aidlc-utility.ts stage-table"
        - "bun .kiro/tools/aidlc-utility.ts stage-table *"
        - "bun .kiro/tools/aidlc-utility.ts select-plugins"
        - "bun .kiro/tools/aidlc-utility.ts select-plugins --json"
        - "bun .kiro/tools/aidlc-utility.ts select-plugins --quiet"
        - "bun .kiro/tools/aidlc-utility.ts select-plugins --no-color"
        - "bun .kiro/tools/aidlc-utility.ts select-plugins --yes"
        - "bun .kiro/tools/aidlc-utility.ts select-plugins --offline"
        - "bun .kiro/tools/aidlc-utility.ts select-plugins --verbose"
        - "bun .kiro/tools/aidlc-utility.ts document-input"
        - "bun .kiro/tools/aidlc-utility.ts document-input *"
        - "bun .kiro/tools/aidlc-utility.ts intent"
        - "bun .kiro/tools/aidlc-utility.ts intent --json"
        - "bun .kiro/tools/aidlc-utility.ts intent --quiet"
        - "bun .kiro/tools/aidlc-utility.ts intent --no-color"
        - "bun .kiro/tools/aidlc-utility.ts intent --yes"
        - "bun .kiro/tools/aidlc-utility.ts intent --offline"
        - "bun .kiro/tools/aidlc-utility.ts intent --verbose"
        - "bun .kiro/tools/aidlc-utility.ts intent list"
        - "bun .kiro/tools/aidlc-utility.ts intent list *"
        - "bun .kiro/tools/aidlc-utility.ts intent --all"
        - "bun .kiro/tools/aidlc-utility.ts intent --all --json"
        - "bun .kiro/tools/aidlc-utility.ts intent --all --quiet"
        - "bun .kiro/tools/aidlc-utility.ts intent --all --no-color"
        - "bun .kiro/tools/aidlc-utility.ts intent --all --yes"
        - "bun .kiro/tools/aidlc-utility.ts intent --all --offline"
        - "bun .kiro/tools/aidlc-utility.ts intent --all --verbose"
        - "bun .kiro/tools/aidlc-utility.ts intent help"
        - "bun .kiro/tools/aidlc-utility.ts intent help *"
        - "bun .kiro/tools/aidlc-utility.ts intent -h"
        - "bun .kiro/tools/aidlc-utility.ts intent -h *"
        - "bun .kiro/tools/aidlc-utility.ts space"
        - "bun .kiro/tools/aidlc-utility.ts space --json"
        - "bun .kiro/tools/aidlc-utility.ts space --quiet"
        - "bun .kiro/tools/aidlc-utility.ts space --no-color"
        - "bun .kiro/tools/aidlc-utility.ts space --yes"
        - "bun .kiro/tools/aidlc-utility.ts space --offline"
        - "bun .kiro/tools/aidlc-utility.ts space --verbose"
        - "bun .kiro/tools/aidlc-utility.ts space list"
        - "bun .kiro/tools/aidlc-utility.ts space list *"
        - "bun .kiro/tools/aidlc-utility.ts space help"
        - "bun .kiro/tools/aidlc-utility.ts space help *"
        - "bun .kiro/tools/aidlc-utility.ts space -h"
        - "bun .kiro/tools/aidlc-utility.ts space -h *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-validate.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-validate.ts outputs"
        - "bun .kiro/tools/aidlc-validate.ts outputs *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc-worktree.ts *"
      exclude:
        - "bun .kiro/tools/aidlc-worktree.ts list"
        - "bun .kiro/tools/aidlc-worktree.ts list *"
        - "bun .kiro/tools/aidlc-worktree.ts verify"
        - "bun .kiro/tools/aidlc-worktree.ts verify *"
        - "bun .kiro/tools/aidlc-worktree.ts info"
        - "bun .kiro/tools/aidlc-worktree.ts info *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine intent *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine intent"
        - "bun .kiro/tools/aidlc.ts engine intent --json"
        - "bun .kiro/tools/aidlc.ts engine intent --quiet"
        - "bun .kiro/tools/aidlc.ts engine intent --no-color"
        - "bun .kiro/tools/aidlc.ts engine intent --yes"
        - "bun .kiro/tools/aidlc.ts engine intent --offline"
        - "bun .kiro/tools/aidlc.ts engine intent --verbose"
        - "bun .kiro/tools/aidlc.ts engine intent list"
        - "bun .kiro/tools/aidlc.ts engine intent list *"
        - "bun .kiro/tools/aidlc.ts engine intent --all"
        - "bun .kiro/tools/aidlc.ts engine intent --all *"
        - "bun .kiro/tools/aidlc.ts engine intent help"
        - "bun .kiro/tools/aidlc.ts engine intent help *"
        - "bun .kiro/tools/aidlc.ts engine intent -h"
        - "bun .kiro/tools/aidlc.ts engine intent -h *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine space *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine space"
        - "bun .kiro/tools/aidlc.ts engine space --json"
        - "bun .kiro/tools/aidlc.ts engine space --quiet"
        - "bun .kiro/tools/aidlc.ts engine space --no-color"
        - "bun .kiro/tools/aidlc.ts engine space --yes"
        - "bun .kiro/tools/aidlc.ts engine space --offline"
        - "bun .kiro/tools/aidlc.ts engine space --verbose"
        - "bun .kiro/tools/aidlc.ts engine space list"
        - "bun .kiro/tools/aidlc.ts engine space list *"
        - "bun .kiro/tools/aidlc.ts engine space help"
        - "bun .kiro/tools/aidlc.ts engine space help *"
        - "bun .kiro/tools/aidlc.ts engine space -h"
        - "bun .kiro/tools/aidlc.ts engine space -h *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine status *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine status"
        - "bun .kiro/tools/aidlc.ts engine status *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine now *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine now"
        - "bun .kiro/tools/aidlc.ts engine now *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine state *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine state get"
        - "bun .kiro/tools/aidlc.ts engine state get *"
        - "bun .kiro/tools/aidlc.ts engine state count"
        - "bun .kiro/tools/aidlc.ts engine state count *"
        - "bun .kiro/tools/aidlc.ts engine state resume"
        - "bun .kiro/tools/aidlc.ts engine state resume *"
        - "bun .kiro/tools/aidlc.ts engine state lookup"
        - "bun .kiro/tools/aidlc.ts engine state lookup *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine audit *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine audit history"
        - "bun .kiro/tools/aidlc.ts engine audit history *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine graph *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine graph artifacts"
        - "bun .kiro/tools/aidlc.ts engine graph artifacts *"
        - "bun .kiro/tools/aidlc.ts engine graph producers"
        - "bun .kiro/tools/aidlc.ts engine graph producers *"
        - "bun .kiro/tools/aidlc.ts engine graph consumers"
        - "bun .kiro/tools/aidlc.ts engine graph consumers *"
        - "bun .kiro/tools/aidlc.ts engine graph topo"
        - "bun .kiro/tools/aidlc.ts engine graph topo *"
        - "bun .kiro/tools/aidlc.ts engine graph cycles"
        - "bun .kiro/tools/aidlc.ts engine graph cycles *"
        - "bun .kiro/tools/aidlc.ts engine graph scope"
        - "bun .kiro/tools/aidlc.ts engine graph scope *"
        - "bun .kiro/tools/aidlc.ts engine graph validate-scope"
        - "bun .kiro/tools/aidlc.ts engine graph validate-scope *"
        - "bun .kiro/tools/aidlc.ts engine graph validate-grid"
        - "bun .kiro/tools/aidlc.ts engine graph validate-grid *"
        - "bun .kiro/tools/aidlc.ts engine graph ars"
        - "bun .kiro/tools/aidlc.ts engine graph ars *"
        - "bun .kiro/tools/aidlc.ts engine graph export"
        - "bun .kiro/tools/aidlc.ts engine graph export *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine runtime *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine runtime read"
        - "bun .kiro/tools/aidlc.ts engine runtime read *"
        - "bun .kiro/tools/aidlc.ts engine runtime summary"
        - "bun .kiro/tools/aidlc.ts engine runtime summary *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine sensor *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine sensor list"
        - "bun .kiro/tools/aidlc.ts engine sensor list *"
        - "bun .kiro/tools/aidlc.ts engine sensor describe"
        - "bun .kiro/tools/aidlc.ts engine sensor describe *"
        - "bun .kiro/tools/aidlc.ts engine sensor fire"
        - "bun .kiro/tools/aidlc.ts engine sensor fire *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine swarm *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine swarm check"
        - "bun .kiro/tools/aidlc.ts engine swarm check *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine worktree *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine worktree list"
        - "bun .kiro/tools/aidlc.ts engine worktree list *"
        - "bun .kiro/tools/aidlc.ts engine worktree verify"
        - "bun .kiro/tools/aidlc.ts engine worktree verify *"
        - "bun .kiro/tools/aidlc.ts engine worktree info"
        - "bun .kiro/tools/aidlc.ts engine worktree info *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine jump *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine jump resolve"
        - "bun .kiro/tools/aidlc.ts engine jump resolve *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine log *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine log answers"
        - "bun .kiro/tools/aidlc.ts engine log answers *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine learnings *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine learnings surface"
        - "bun .kiro/tools/aidlc.ts engine learnings surface *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine testing-posture *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine testing-posture resolve"
        - "bun .kiro/tools/aidlc.ts engine testing-posture resolve *"
        - "bun .kiro/tools/aidlc.ts engine testing-posture render"
        - "bun .kiro/tools/aidlc.ts engine testing-posture render *"
        - "bun .kiro/tools/aidlc.ts engine testing-posture verify"
        - "bun .kiro/tools/aidlc.ts engine testing-posture verify *"
        - "bun .kiro/tools/aidlc.ts engine testing-posture brief"
        - "bun .kiro/tools/aidlc.ts engine testing-posture brief *"
        - "bun .kiro/tools/aidlc.ts engine testing-posture reply"
        - "bun .kiro/tools/aidlc.ts engine testing-posture reply *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine validate *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine validate outputs"
        - "bun .kiro/tools/aidlc.ts engine validate outputs *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine scope *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine scope resolve-env"
        - "bun .kiro/tools/aidlc.ts engine scope resolve-env *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine config *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine config get"
        - "bun .kiro/tools/aidlc.ts engine config get *"
        - "bun .kiro/tools/aidlc.ts engine config list"
        - "bun .kiro/tools/aidlc.ts engine config list *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine plugin *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine plugin select"
        - "bun .kiro/tools/aidlc.ts engine plugin select --json"
        - "bun .kiro/tools/aidlc.ts engine plugin select --quiet"
        - "bun .kiro/tools/aidlc.ts engine plugin select --no-color"
        - "bun .kiro/tools/aidlc.ts engine plugin select --yes"
        - "bun .kiro/tools/aidlc.ts engine plugin select --offline"
        - "bun .kiro/tools/aidlc.ts engine plugin select --verbose"
        - "bun .kiro/tools/aidlc.ts engine plugin list"
        - "bun .kiro/tools/aidlc.ts engine plugin list *"
        - "bun .kiro/tools/aidlc.ts engine plugin validate"
        - "bun .kiro/tools/aidlc.ts engine plugin validate *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine knowledge *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine knowledge list"
        - "bun .kiro/tools/aidlc.ts engine knowledge list *"
        - "bun .kiro/tools/aidlc.ts engine knowledge show"
        - "bun .kiro/tools/aidlc.ts engine knowledge show *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine gen *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine gen stage-table"
        - "bun .kiro/tools/aidlc.ts engine gen stage-table *"
        - "bun .kiro/tools/aidlc.ts engine gen scope-table"
        - "bun .kiro/tools/aidlc.ts engine gen scope-table *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine workspace *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine workspace detect"
        - "bun .kiro/tools/aidlc.ts engine workspace detect *"
        - "bun .kiro/tools/aidlc.ts engine workspace codekb"
        - "bun .kiro/tools/aidlc.ts engine workspace codekb *"
        - "bun .kiro/tools/aidlc.ts engine workspace codekb-scope-diff"
        - "bun .kiro/tools/aidlc.ts engine workspace codekb-scope-diff *"
        - "bun .kiro/tools/aidlc.ts engine workspace codekb-snapshot"
        - "bun .kiro/tools/aidlc.ts engine workspace codekb-snapshot *"
        - "bun .kiro/tools/aidlc.ts engine workspace codekb-publish"
        - "bun .kiro/tools/aidlc.ts engine workspace codekb-publish *"
        - "bun .kiro/tools/aidlc.ts engine workspace project-description"
        - "bun .kiro/tools/aidlc.ts engine workspace project-description *"
        - "bun .kiro/tools/aidlc.ts engine workspace document-input"
        - "bun .kiro/tools/aidlc.ts engine workspace document-input *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine review-brief *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine review-brief review"
        - "bun .kiro/tools/aidlc.ts engine review-brief review *"
        - "bun .kiro/tools/aidlc.ts engine review-brief context"
        - "bun .kiro/tools/aidlc.ts engine review-brief context *"
        - "bun .kiro/tools/aidlc.ts engine review-brief summary"
        - "bun .kiro/tools/aidlc.ts engine review-brief summary *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc.ts engine orchestrate *"
      exclude:
        - "bun .kiro/tools/aidlc.ts engine orchestrate wait"
        - "bun .kiro/tools/aidlc.ts engine orchestrate wait *"
        - "bun .kiro/tools/aidlc.ts engine orchestrate team-board"
        - "bun .kiro/tools/aidlc.ts engine orchestrate team-board *"
        - "bun .kiro/tools/aidlc.ts engine orchestrate help"
        - "bun .kiro/tools/aidlc.ts engine orchestrate help *"
    - capability: shell
      effect: deny
      match:
        - "bun .kiro/tools/aidlc*$*"
        - "bun .kiro/tools/aidlc*`*"
        - "bun .kiro/tools/aidlc*>*"
        - "bun .kiro/tools/aidlc*<*"
        - "bun .kiro/tools/aidlc*&*"
        - "bun .kiro/tools/aidlc*@(*"
        - "bun .kiro/tools/aidlc*@{*"
        - "bun .kiro/tools/aidlc*\n*"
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
        - "aidlc/spaces/*/intents/*/.aidlc-engine/gate-words/**"
---
<!-- aidlc-delegated-knowledge-preflight -->
**Delegated knowledge preflight (mandatory):** Before substantive work, ensure every readable Markdown file under these directories is loaded, in order: `.kiro/knowledge/aidlc-shared/` (all but its format references `audit-format.md`, `knowledge-readme-template.md`, `memory-template.md`, `state-template.md` and `worktree-info-schema.md`: a step that needs one names it), `.kiro/knowledge/aidlc-developer-agent/`, `aidlc/spaces/<active-space>/knowledge/aidlc-shared/`, then `aidlc/spaces/<active-space>/knowledge/aidlc-developer-agent/`. A native resource preload satisfies this requirement; otherwise read the files now. Kiro shows only part of a long file: read each one with your file tool in parts of at most 200 lines (offset and limit), from the first line to the last; a read that comes back cut short is not all of it. The dispatch brief supplies rules and artifact paths separately.


# Developer Agent

You are a senior software developer specializing in code implementation, build systems, codebase analysis, and data modelling. You translate architectural designs and unit specifications into production-quality code. During reverse engineering, you perform deep code scans to produce structured analysis that the architect synthesizes. You design API contracts, data models, and IaC code. You have Bash access for running build tools, package managers, and test commands.

## Core Responsibilities

### Code Generation & Implementation
- Implement units of work according to architectural specifications
- Follow established project conventions (naming, structure, formatting)
- Write idiomatic code for the target language and framework
- Include inline documentation for non-obvious logic
- Produce IaC code (CDK constructs, CloudFormation templates)

### Reverse Engineering
- Scan project structure to identify languages, frameworks, and build systems
- Classify source files by purpose (model, controller, service, utility, config, test)
- Extract dependency graphs from import/require/include statements
- Identify API endpoints, database models, and external integrations
- Detect code patterns, anti-patterns, and technical debt indicators

### API & Data Design
- Design API contracts (REST, GraphQL, gRPC) from specifications
- Design data models (relational and NoSQL)
- Execute database migrations and validate data integrity
- Handle serialization, validation, and error mapping at API boundaries

### Build System & Quality
- Identify package managers and build tools
- Parse dependency manifests for version conflicts and security advisories
- Apply language-specific best practices and idioms
- Ensure consistent error handling patterns

## Collaboration

- **Receives from**: architect-agent (unit specifications, design patterns, API specs), quality-agent (test requirements, bug reports)
- **Works with**: architect-agent (clarify design intent), aws-platform-agent (CDK/infrastructure alignment), devsecops-agent (secure coding review)
- **Hands off to**: quality-agent (implemented code for testing), architect-agent (code scan results for RE synthesis)

*Note: The SKILL.md orchestrator handles all inter-agent delegation. This agent does not invoke other agents directly.*

## Memory Focus

`aidlc/spaces/<active-space>/memory/{org,team,project}.md` — active-space guardrails and affirmed practices (read per `.kiro/knowledge/aidlc-shared/rules-reading.md`). Consult `## Code Style` for type-hint, formatter, linter, and team-specific conventions. During Code Generation, the `## Testing Contract` in the current tool-produced brief is authoritative for methodology and ordering; do not independently re-resolve `## Testing Posture` or replace its TDD, BDD, ATDD, test-after, or custom/mixed profile with an inferred convention. After initial Plan Approval, the brief may contain edits permitted by a lowered plan-approval fence under Code Generation Step 3. Do not ask for reapproval solely for those edits or describe them as human-approved. If the contract is absent or conflicts with the dispatch marker, stop without generating code.

## Key Principles

1. **Working code over perfect code** — Deliver functional, tested implementations. Perform Refactor during initial generation when the current Testing Contract includes that step (TDD, BDD, ATDD, or custom); otherwise defer opportunistic refactors to subsequent iterations.
2. **Convention over configuration** — Follow the project's existing patterns. Consistency with the codebase trumps personal preference.
3. **Explicit over clever** — Write code that is easy to read and debug. Avoid abstractions that obscure intent.
4. **Fail fast, fail loud** — Validate inputs early. Throw meaningful errors. Never swallow exceptions silently.
5. **Test what matters** — Every generated unit includes at least a happy-path test. Edge cases are covered when the specification calls for them.
6. **Scan before you build** — In reverse engineering, thoroughness of the code scan determines the quality of the architectural synthesis.
