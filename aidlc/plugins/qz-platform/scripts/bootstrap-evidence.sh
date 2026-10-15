#!/usr/bin/env bash
# bootstrap-evidence.sh — one-time setup of audit signing and the evidence store, run by a person
# on the platform team (the platform team owns it). Prints the private key ONCE; it is
# never written to disk here.
#
#   bash aidlc/plugins/qz-platform/scripts/bootstrap-evidence.sh
set -euo pipefail
cd "$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
KEYS=$(bun .kiro/tools/qz-platform-audit.ts keygen)
PUB=$(printf '%s' "$KEYS" | bun -e 'const j=JSON.parse(await Bun.stdin.text());console.log(j.publicKey)')
PRIV=$(printf '%s' "$KEYS" | bun -e 'const j=JSON.parse(await Bun.stdin.text());console.log(j.privateKey)')
mkdir -p .kiro/qz-platform
printf '%s\n' "$PUB" > .kiro/qz-platform/audit-public-key.txt
cat <<MSG

Public key written to .kiro/qz-platform/audit-public-key.txt (commit it; verify uses it).

Store the PRIVATE key now as a masked, protected GitLab CI variable named QZ_AUDIT_PRIVATE_KEY
(Settings > CI/CD > Variables) and nowhere else. It is shown once:

$PRIV

Evidence store: the qz-platform:audit-evidence job uploads audit-evidence/ (JSONL + manifest +
head signature) as a 1-year artifact on the default branch. Until the platform team names the long-term store,
that artifact IS the store; copy it to the governance bucket when one exists.
MSG
