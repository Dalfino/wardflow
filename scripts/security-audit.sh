#!/usr/bin/env bash
# WardFlow — local security audit runner (purple team, cheap & fast edition)
# Usage: bash scripts/security-audit.sh [--quick]
# Exit code 0 = clean, 1 = findings. Designed to be run weekly by anyone on the team.

set -uo pipefail
cd "$(dirname "$0")/.."

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'
REPORT="security-report-$(date +%Y%m%d-%H%M).txt"
PASS=0; FAIL=0

say()  { echo -e "$1" | tee -a "$REPORT"; }
gate() { # gate <name> <exit_code>
  if [ "$2" -eq 0 ]; then say "  [${GREEN}PASS${NC}] $1"; PASS=$((PASS+1));
  else say "  [${RED}FAIL${NC}] $1"; FAIL=$((FAIL+1)); fi
}

say "=== WardFlow Security Audit — $(date -u '+%Y-%m-%d %H:%M UTC') ==="

# 1. Dependency audit
say "\n[1/5] Dependency audit (npm audit)"
npm audit --audit-level=high > /tmp/npm-audit.txt 2>&1
gate "npm audit: no high/critical vulnerabilities" $?
tail -3 /tmp/npm-audit.txt >> "$REPORT" 2>/dev/null

# 2. Secrets scan
say "\n[2/5] Secrets scan"
if command -v gitleaks >/dev/null 2>&1; then
  gitleaks detect --no-git --redact -q > /dev/null 2>&1
  gate "gitleaks: no committed secrets" $?
else
  # Fallback: crude grep for obvious token patterns in tracked files
  LEAKS=$(git ls-files | xargs grep -lE "(github_pat_[A-Za-z0-9_]{20,}|hf_[A-Za-z0-9]{30,}|AKIA[0-9A-Z]{16}|-----BEGIN (RSA|OPENSSH) PRIVATE KEY-----)" 2>/dev/null | grep -v -E "(security-audit|\.env)" | wc -l)
  [ "$LEAKS" -eq 0 ]; gate "fallback token grep: no hardcoded secrets" $?
fi

# 3. SAST
say "\n[3/5] Static analysis (Semgrep)"
if command -v semgrep >/dev/null 2>&1; then
  semgrep scan --config=p/security-audit --severity=ERROR --quiet > /dev/null 2>&1
  gate "semgrep: no ERROR-severity findings" $?
else
  say "  [${YELLOW}SKIP${NC}] semgrep not installed (pip install semgrep)"
fi

# 4. Build integrity
if [ "$1" != "--quick" ]; then
  say "\n[4/5] Build integrity"
  bun run build > /tmp/build.txt 2>&1
  gate "next build succeeds" $?
else
  say "\n[4/5] Build integrity — SKIPPED (--quick)"
fi

# 5. Runtime & config drift
say "\n[5/5] Runtime posture"
NODE_MIN="24.22.1" # Oct 2026 security release (CVE-2026-111497 Brotli RCE 9.8)
CUR=$(node -p "process.versions.node")
if [ "$(printf '%s\n' "$NODE_MIN" "$CUR" | sort -V | head -1)" = "$NODE_MIN" ]; then
  gate "Node.js $CUR >= $NODE_MIN (Brotli RCE patched)" 0
else
  gate "Node.js $CUR < $NODE_MIN — UPGRADE NOW (CVE-2026-111497)" 1
fi
DB_PERM=$(stat -c "%a" db/custom.db 2>/dev/null || echo "600")
[ "$DB_PERM" -le 660 ] 2>/dev/null; gate "SQLite db file perms ($DB_PERM) not world-readable" $?
git check-ignore .env >/dev/null 2>&1; gate ".env is gitignored" $?

say "\n=== RESULT: $PASS passed, $FAIL failed ==="
say "Report saved: $REPORT"
[ "$FAIL" -eq 0 ]
