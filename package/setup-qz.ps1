# setup-qz.ps1 - install AWS AI-DLC 2.10.0 plus the QualiZeal plugins into a project (Windows).
#
#   .\setup-qz.ps1 -Target <project-dir> [-Harness kiro-ide|kiro] [-NoDemo]
#   .\setup-qz.ps1 -Target <project-dir> -Uninstall
#
# Needs bun (https://bun.sh) and tar (built into Windows 10+). Idempotent.
param(
  [Parameter(Mandatory = $true)][string]$Target,
  [ValidateSet('kiro-ide', 'kiro')][string]$Harness = 'kiro-ide',
  [switch]$NoDemo,
  [switch]$Uninstall
)
$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Src = Split-Path -Parent $Here
if (-not (Get-Command bun -ErrorAction SilentlyContinue)) { throw 'bun is required (https://bun.sh)' }
New-Item -ItemType Directory -Force -Path $Target | Out-Null
Set-Location $Target
$P = 'aidlc/plugins/qz-platform/scripts/install-team-plugin.ts'

if ($Uninstall) {
  if (Test-Path 'aidlc/plugins/qz-demo/.install-manifest.json') { bun $P qz-demo --uninstall }
  if (Test-Path 'aidlc/plugins/qz-test-automation/.install-manifest.json') { bun $P qz-test-automation --uninstall }
  bun aidlc/plugins/qz-platform/install.ts --uninstall
  exit 0
}

if (-not (Test-Path '.kiro/tools/aidlc.ts')) {
  Write-Host "• copying the AWS AI-DLC 2.10.0 $Harness runtime"
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid())
  New-Item -ItemType Directory -Path $tmp | Out-Null
  tar -xzf (Join-Path $Here "runtime/$Harness.tar.gz") -C $tmp
  Copy-Item -Recurse -Force (Join-Path $tmp "$Harness/*") $Target
  Copy-Item -Force (Join-Path $tmp "$Harness/.gitignore") $Target -ErrorAction SilentlyContinue
  Copy-Item -Recurse -Force (Join-Path $tmp "$Harness/.kiro") $Target
  Remove-Item -Recurse -Force $tmp
}

New-Item -ItemType Directory -Force -Path 'aidlc/plugins' | Out-Null
foreach ($p in 'qz-platform', 'qz-test-automation', 'qz-demo') {
  if ($p -eq 'qz-demo' -and $NoDemo) { continue }
  if (-not (Test-Path "aidlc/plugins/$p")) {
    Copy-Item -Recurse (Join-Path $Src "aidlc/plugins/$p") 'aidlc/plugins/'
    Remove-Item -Recurse -Force "aidlc/plugins/$p/.install-backup", "aidlc/plugins/$p/.install-manifest.json" -ErrorAction SilentlyContinue
  }
}
Write-Host '• installing qz-platform'; bun aidlc/plugins/qz-platform/install.ts
Write-Host '• installing qz-test-automation'; bun $P qz-test-automation
if (-not $NoDemo) { Write-Host '• installing qz-demo'; bun $P qz-demo }
bun .kiro/tools/aidlc.ts doctor
bun .kiro/tools/qz-platform-compliance.ts
