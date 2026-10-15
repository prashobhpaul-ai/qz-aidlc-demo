#!/usr/bin/env bash
# setup-qz.sh - install AWS AI-DLC 2.10.0 plus the QualiZeal plugins into a project.
#
#   ./setup-qz.sh --target <project-dir> [--harness kiro-ide|kiro] [--no-demo]
#       copies the upstream runtime (one harness per workspace: kiro-ide = Kiro IDE, kiro = Kiro CLI),
#       installs qz-platform and qz-test-automation, and qz-demo unless --no-demo, then runs the doctors.
#   ./setup-qz.sh --target <project-dir> --uninstall     removes the QualiZeal plugins, restoring the runtime byte for byte
#
# Needs bun (https://bun.sh). Idempotent.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$(cd "$HERE/.." && pwd)"
HARNESS=kiro-ide; TARGET=""; DEMO=1; MODE=install
while [ $# -gt 0 ]; do case "$1" in
  --harness) HARNESS="$2"; shift 2;; --target) TARGET="$2"; shift 2;; --no-demo) DEMO=0; shift;;
  --uninstall) MODE=uninstall; shift;; *) echo "unknown option $1"; exit 2;; esac; done
[ -n "$TARGET" ] || { echo "--target <project-dir> is required"; exit 2; }
[ "$HARNESS" = kiro ] || [ "$HARNESS" = kiro-ide ] || { echo "--harness must be kiro-ide or kiro"; exit 2; }
command -v bun >/dev/null || { echo "bun is required (https://bun.sh)"; exit 1; }
mkdir -p "$TARGET"; TARGET="$(cd "$TARGET" && pwd)"; cd "$TARGET"
P="aidlc/plugins/qz-platform/scripts/install-team-plugin.ts"
if [ "$MODE" = uninstall ]; then
  [ -f aidlc/plugins/qz-demo/.install-manifest.json ] && bun "$P" qz-demo --uninstall
  [ -f aidlc/plugins/qz-test-automation/.install-manifest.json ] && bun "$P" qz-test-automation --uninstall
  bun aidlc/plugins/qz-platform/install.ts --uninstall
  exit 0
fi
if [ ! -f .kiro/tools/aidlc.ts ]; then
  echo "• copying the AWS AI-DLC 2.10.0 $HARNESS runtime"
  tmp="$(mktemp -d)"; tar -xzf "$HERE/runtime/$HARNESS.tar.gz" -C "$tmp"; cp -r "$tmp/$HARNESS/." "$TARGET/"; rm -rf "$tmp"
fi
mkdir -p aidlc/plugins
for p in qz-platform qz-test-automation qz-demo; do
  [ "$p" = qz-demo ] && [ "$DEMO" = 0 ] && continue
  [ -d "aidlc/plugins/$p" ] || { cp -r "$SRC/aidlc/plugins/$p" aidlc/plugins/; rm -rf "aidlc/plugins/$p/.install-backup" "aidlc/plugins/$p/.install-manifest.json"; }
done
echo "• installing qz-platform"; bun aidlc/plugins/qz-platform/install.ts | tail -1
echo "• installing qz-test-automation"; bun "$P" qz-test-automation | tail -1
[ "$DEMO" = 1 ] && { echo "• installing qz-demo"; bun "$P" qz-demo | tail -1; }
bun .kiro/tools/aidlc.ts doctor | tail -3 | head -1
bun .kiro/tools/qz-platform-compliance.ts | tail -1
