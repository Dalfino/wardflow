# WardFlow

**Hospital ward coordination, end to end — leave & coverage, guarantee letters, discharge readiness.**
Two platforms in one codebase: **WardFlow** (ward coordination board) and **GL Command Center**
(guarantee-letter & insurance operations). Built solo during a four-month hospital IT engagement.

![tests](https://img.shields.io/badge/security-purple--teamed-brightgreen)
![stack](https://img.shields.io/badge/stack-Next.js%20·%20TypeScript%20·%20Prisma-blue)
![data](https://img.shields.io/badge/data-100%25%20synthetic-orange)
![license](https://img.shields.io/badge/license-MIT-informational)

## Screenshots

<p align="center">
  <img src="download/wardflow-final-home.png" alt="WardFlow home" width="46%">
  <img src="download/wardflow-final-calendar.png" alt="WardFlow calendar" width="46%">
</p>
<p align="center">
  <img src="download/wardflow-gl-drafter.png" alt="GL drafter" width="46%">
  <img src="download/wardflow-calendar-mobile.png" alt="Mobile view" width="46%">
</p>

## What it does

- **Leave & coverage** — request → approve → coverage board with conflict detection, ward
  calendars (desktop & mobile) and notification emails via Microsoft Graph.
- **Guarantee-letter operations (GL Command Center)** — 8-stage GL lifecycle, 9 server-enforced
  stage transitions, SLA clocks, a PDPA 72-hour breach clock, and money handled as integer *sen*
  (no floating-point drift).
- **Ops analytics** — a KPI command center: SLA-breach and top-up alert strips, an 8-stage
  pipeline funnel, weekly volume trends and per-insurer SLA scoreboards.
- **AI-assisted drafting, guarded** — GL clinical justification drafts run behind an LLM output
  guard (injection scrub, PII masking, OWASP LLM Top-10 checks).

## Engineering for reliability & security

- 5-role RBAC on every mutation, layered CSRF defence, sliding-window rate limiting, an
  append-only audit trail and 10 hardened edge headers (Caddy), verified by a 61/61 API
  regression suite.
- **Self-run purple-team engagement before handover** — 17 vulnerabilities found and fixed:
  a session-token race (16 concurrent requests → exactly one session), MIME-confusion upload,
  and more. 16/16 re-verified blocked with per-finding evidence artifacts.
- **Measured performance** (reported in [`docs/EVIDENCE.md`](docs/EVIDENCE.md)): 508–517 req/s
  at 0 errors, p99 ≤ 68 ms, 613 ms cold start, 615 ms SIGKILL-to-healthy.
- Supply-chain checks: 0 committed secrets, 0 known CVEs in dependencies, CycloneDX SBOM.
- CI: [`security-audit.yml`](.github/workflows/security-audit.yml) runs the audit pipeline on
  every push.

## Repository tour

| Path | What's there |
|---|---|
| `src/` | Next.js app (App Router) — API routes, RBAC, audit, email |
| `prisma/` | Schema: staff, wards, leave, GLs, audit trail |
| `security/` | `purple-team-playbook.md` — the full engagement playbook |
| `docs/` | Engineering master document (DOCX) + Security Posture report (PDF) |
| `scripts/` | Runtime build + verification scripts |
| `download/` | Screenshots + the two reports as standalone files |

## Quickstart

```bash
bun install
npm run db:generate
npm run db:push
npm run dev          # http://localhost:3000
```

## Honest scope

- **Synthetic data only.** Every patient, staff member and ward in the seed data is fabricated;
  no real PHI exists in this repository or its history.
- Built as a **contracted internal tool** for a hospital IT team (Aug–Nov 2026), published here
  as a portfolio reference with the employer unnamed.
- **Not a certified medical device.** Administrative coordination software, not clinical
  decision-making.

## License

MIT — see [LICENSE](LICENSE).
