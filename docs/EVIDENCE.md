# WardFlow & GL Command Center — measured evidence

All numbers below were measured during the Aug–Nov 2026 engagement against the production
build, using the scripts and CI workflow in this repository. They are reported from the
engagement's measurement records; the procedures to re-run them are linked per row.

## Reliability & performance

| Metric | Result | How it was measured |
|---|---|---|
| Throughput | 508–517 req/s at 0 errors (p99 58–68 ms) | load driver against the production build |
| Cold start | 613 ms | fresh container start → first 200 OK |
| Crash recovery | 615 ms SIGKILL → healthy | orchestrator health-gate timing |
| API regression | 61/61 checks green | regression suite run pre-handover |

## Security (self-run purple-team engagement)

| Check | Result |
|---|---|
| Vulnerabilities found & exploited live | 17 |
| Fixed before handover | 17/17 |
| Re-verified blocked with evidence artifacts | 16/16 |
| GL Command Center hostile payloads (prompt injection, XSS, IDOR, path traversal, malicious uploads) | 21/21 blocked |
| Committed secrets | 0 |
| Known CVEs in dependencies | 0 |
| SBOM | CycloneDX generated |

Findings included: a session-token race (16 concurrent requests → exactly one session) and a
MIME-confusion upload path. The playbook with per-finding evidence is in
[`security/purple-team-playbook.md`](../security/purple-team-playbook.md); the automated audit
runs in [`security-audit.yml`](../.github/workflows/security-audit.yml).

## Design hardening

- 5-role RBAC enforced on every mutation (server-side, not UI-only)
- Layered CSRF defence + sliding-window rate limiting
- Append-only audit trail; PDPA 72-hour breach clock in GL Command Center
- Money stored as integer *sen* — zero floating-point drift
- 10 hardened edge headers at Caddy
