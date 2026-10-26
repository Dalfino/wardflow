# Security Policy — WardFlow

Internal hospital coordination tool. Non-clinical data only, but trust is the product. This policy defines how we keep it that way.

## Patch SLAs (agile posture — assume new CVEs will keep coming)

| Severity (CVSS v3.1) | SLA (from advisory) | Action |
|---|---|---|
| Critical (≥9.0) or actively exploited | **24 hours** | Patch or mitigating control (WAF rule, disable feature); document in commit |
| High (7.0–8.9) | **7 days** | Patch in regular release |
| Medium (4.0–6.9) | **30 days** | Batch with next dependency refresh |
| Low (<4.0) | Next quarter | Batch |

Rule of thumb proven in Oct 2026: the Node.js Brotli RCE (CVE-2026-111497, CVSS 9.8) went from advisory to patched in our tree the same week. That is the standard.

## Automated audits

- **GitHub Actions** (`.github/workflows/security-audit.yml`): gitleaks + npm audit + OSV-Scanner + Semgrep + Trivy, every push and every Monday 01:30 UTC. Failure blocks merge.
- **Local** (`bash scripts/security-audit.sh`): same gates, runnable on the hospital VM without CI.

## Reporting a vulnerability

Internal tool — report directly to the tech team lead (or #wardflow-dev channel). Do **not** open a public GitHub issue for anything involving patient or staff data. Acknowledgment within 1 working day.

## Secrets handling

- No tokens/PATs/keys in code, ever. `.env` is gitignored; gitleaks enforces it in CI.
- GitHub PAT is stored only in the developer's local `.env` and personal credential store.
- When we hit phase 2: SOPS+age for config secrets, Keycloak for identity (deferred, not dropped — same policy, lighter runtime).

## Data protection (PDPA-conscious)

- Patient name is **never** sent to LLM providers — MRN only, `[Add: ...]` placeholders in drafts.
- All state changes append to an immutable `CaseEvent` audit trail (EMRAM 7 auditors will inspect).
- SQLite file permissions are checked in every audit run; production moves to Postgres with disk encryption.

## Dependency policy

- `package-lock.json` is committed; `npm audit --audit-level=high` is a merge gate.
- Transitive-dep fixes use `overrides` in `package.json` (see the sharp/prismjs/js-yaml example in history).
- Node.js runtime: track LTS security releases; bump patch version within SLA above. `.nvmrc` pins the minimum safe version.
