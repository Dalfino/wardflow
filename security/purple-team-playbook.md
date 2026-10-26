# WardFlow Purple Team Playbook

**Purple teaming = red team techniques + blue team detection, run as a loop, not an event.**
We are a small in-house hospital team. We don't run a SOC. So our purple program is deliberately lightweight: **automated emulation of the attacks most likely to hit us, checked weekly, with detection validation documented here.**

## Threat model (what we actually fear)

Ranked by likelihood × impact for a hospital internal coordination app:

1. **Supply chain (npm)** — Shai-Hulud worm (Sep 2025, 500+ packages), qix/chalk hijack (2.6B weekly downloads), ongoing 2026 waves (CSA AD-2026-009). *Most likely vector; we install packages weekly.*
2. **Credential theft** — our GitHub PAT / HF token / future M365 Graph credentials. Worms like Shai-Hulud specifically harvest these.
3. **Runtime RCE in stack components** — Node.js CVE-2026-111497 (Brotli, 9.8), Next.js CVE-2025-29927 middleware bypass + 23 documented CVEs since 2025, React Server Components DoS/RCE chain (Dec 2025).
4. **Ransomware / lateral movement** — healthcare had a record 772 large breaches in 2025 (HIPAA Journal). If hospital AD is compromised, WardFlow is a bystander — our job is to not amplify it.
5. **Insider / misuse** — over-broad data access; mitigated by audit trail + least privilege.

## Attack emulations we run (mapped to MITRE ATT&CK)

| # | Technique | ATT&CK | Emulation tool | Our detection/validation | Cadence |
|---|---|---|---|---|---|
| T1 | Malicious npm postinstall exfil (Shai-Hulud style) | T1059.007 / T1195.002 | Splunk `npm-threat-emulation` repo; manual: install test pkg with honeypot `.npmrc` + canary token | Canary token fires; `npm install` runs with `--ignore-scripts` in CI; lockfile diff review in PRs | Monthly |
| T2 | Secrets in git history | T1552.001 | gitleaks full-history scan (CI) | Pipeline fails; no token ever in history since day 1 | Every push |
| T3 | Dependency CVE injection | T1195 | OSV-Scanner + npm audit (CI) | Pipeline fails on high+ | Every push + weekly |
| T4 | Auth bypass on API routes (CVE-2025-29927-style header tricks, cookie tampering) | T1068 | curl script: send `x-middleware-subrequest`, malformed Bearer, homoglyph `@` emails | 401/403 returned; Semgrep `p/security-audit` on route handlers | Monthly |
| T5 | DoS resilience (Next.js image-optimizer / RSC deserialization CVEs) | T1499 | Scripted burst of malformed POSTs to staging | Rate-limit + graceful 4xx; app recovers without restart | Quarterly |
| T6 | Lateral movement drill (phish → workstation → GitHub PAT scope) | T1078 | Tabletop (Atomic Red Team T1078.004 tests on a lab VM only) | PAT scoped: contents:write on 1 repo, expiry ≤ 90 days; no org-wide tokens | Quarterly tabletop |
| T7 | Audit-trail integrity (delete/alter CaseEvent) | T1070.002 | Attempt DELETE/PATCH on events API | API rejects; append-only verified | Monthly |

## Tool inventory (all free / open source)

- **Detection tests**: [Atomic Red Team](https://github.com/redcanaryco/atomic-red-team) (1,225 tests, ATT&CK v19), [MITRE Caldera](https://github.com/mitre/caldera) (autonomous emulation — phase 2, needs a lab VM), [Infection Monkey](https://github.com/guardicore/monkey) (lateral-movement BAS).
- **Supply chain**: OSV-Scanner, npm audit, gitleaks, [Splunk npm-threat-emulation](https://github.com/splunk/npm-threat-emulation) + Package-Inferno for safe simulation.
- **SAST/config**: Semgrep (`p/security-audit`, `p/typescript`), Trivy.
- **Hugging Face (for our phase-2 edge AI)**: verify model provenance — only load models from trusted orgs, check file hashes, run `safetensors` format only (never pickle `.bin` from unknown uploaders). Model repositories are an attack surface too (malicious pickle payloads are a known HF issue class).

## Cadence & ownership

| Frequency | Activity | Who |
|---|---|---|
| Continuous (CI) | gitleaks / npm audit / OSV / Semgrep / Trivy | GitHub Actions |
| Weekly | `scripts/security-audit.sh` on prod VM; skim nodejs-sec & npm advisories | Rotating dev |
| Monthly | Playbook rows T1, T4, T7 executed + documented | Tech lead |
| Quarterly | T5, T6 tabletop; patch-level runtime upgrades review | Whole team |

## Rules of engagement

1. Emulations run on **staging or lab VMs only** — never against the production hospital network.
2. Every emulation is logged here with date + result (append-only, like our CaseEvents).
3. A technique that fails emulation → opens a ticket with the patch SLA from `SECURITY.md`.
4. No engagement without a rollback plan; nothing that touches real PHI even in testing.
