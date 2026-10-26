// Sections 1-4: Executive Summary, Purpose & Architecture, Infrastructure Inventory, Controls Baseline
const { h1, h2, h3, body, r, bullet, caption, noteP, dataTable } = require("./lib");

function section1() {
  return [
    h1("1. Executive Summary"),
    body("WardFlow is an internal coordination application built by the hospital technology team to reduce the administrative burden on doctors. It digitises three workflows that currently generate the most coordination noise: medical leave notification and coverage, guarantee letter (GL) tracking with insurers, and discharge coordination across billing, pharmacy, transport, and family. WardFlow is deliberately not an electronic medical record (EMR) and does not replace InterSystems TrakCare; it is a thin coordination and accountability layer that sits beside the EMR, keeps patient identifiers to a minimum, and treats every state change as an auditable event."),
    body("This master document is the single A-to-Z reference for the system's infrastructure, engineering controls, security posture, data protection posture, and compliance readiness. It exists because the application handles staff and patient-adjacent data in a hospital environment, and because the system is expected to face deep technical review by hospital IT governance, HIMSS EMRAM Stage 7 assessors, and internal or external auditors. Every claim in this document is written to be verifiable against the codebase, the Git history, or the automated audit pipeline; where a control is not yet implemented, it is recorded honestly as a gap with a target phase, because an accurate gap register is itself audit evidence."),
    body([
      r("The current posture in brief: the codebase carries "),
      r("zero known dependency vulnerabilities", { bold: true }),
      r(" after a remediation pass that fixed 32 findings including two critical ones; a five-gate automated security audit (secret scanning, dependency audit, OSV scanning, static analysis, container/fs scanning) runs on every push, every pull request, and weekly; a purple-team emulation playbook with seven MITRE ATT&CK-mapped exercises is in place; and the append-only case event log, email audit log, and PHI-minimised AI drafting already satisfy several EMRAM Stage 7 evidence expectations. The most significant open gaps are the single-user authentication placeholder, the absence of automated backups and a monitoring stack, and single-instance in-memory rate limiting; all are registered in the risk register in Section 10 with owners and target phases."),
    ]),
    body("The document is organised as follows. Section 2 defines purpose, scope, and architecture. Section 3 inventories the infrastructure from A to Z. Section 4 maps the engineering controls baseline to current status. Section 5 covers the engineering domains that a standard checklist commonly misses. Sections 6 to 9 cover the security pipeline, PDPA compliance, HIMSS/EMRAM readiness, and operational runbooks. Section 10 consolidates the risk register and the remediation roadmap.", { after: 200 }),
  ];
}

function section2() {
  return [
    h1("2. System Purpose, Scope and Architecture"),

    h2("2.1 Purpose and Product Philosophy"),
    body("The core insight behind WardFlow is that most of the administrative pain doctors experience is a coordination problem, not an intelligence problem. A covering doctor who does not know they are covering, an insurer waiting for a justification nobody drafted, and a discharge stalled because nobody told pharmacy are failures of notification, ownership, and acknowledgement. The product therefore optimises for boring reliability: one shared board of cases, explicit role assignments with acknowledgement, deadlines, escalation, and a formal email paper trail. Language model (LLM) features exist only as draft generators that a doctor reviews, edits, and approves; the UI never blocks on an AI call, and the doctor is always the approver of record."),
    body("Three workflows are in scope for the minimum viable product (MVP). First, leave cases: a doctor going on leave creates a case, assigns a covering doctor, and the system tracks acknowledgement so coverage is never silent. Second, GL cases: guarantee letter requests carry insurer, panel, procedure, indication, and estimated cost, and can generate a draft clinical justification for the doctor to review. Third, discharge cases: a multi-role checklist spanning reviewer, billing, pharmacy, transport, and family contact, each with acknowledgement tracking. Out of scope for the MVP: writing anything back to TrakCare, clinical decision support, ordering, and any workflow that would place the application on the critical path of patient care."),

    h2("2.2 Architecture Overview"),
    body("WardFlow is a single Next.js application deployed as a standalone Node.js server behind a Caddy reverse proxy, with SQLite as the prototype database. The schema is deliberately PostgreSQL-compatible so the phase-2 swap is a configuration change, not a rewrite. All business state flows through a small REST API surface defined in Section 3.4; the UI is a React 19 single-page experience using server rendering for shell pages and client components for interactive boards."),
    caption("Table 1: Architectural layers"),
    dataTable({
      headers: ["Layer", "Technology", "Responsibility"],
      widths: [22, 30, 48],
      rows: [
        ["Edge / proxy", "Caddy (port 81)", "TLS termination on the box, reverse proxy to localhost:3000, forwards X-Forwarded-For, X-Forwarded-Proto, X-Real-IP headers"],
        ["Application", "Next.js 16 (App Router, standalone output), React 19, TypeScript 5", "Server-rendered UI, REST API routes, input validation, rate limiting, audit logging"],
        ["Data access", "Prisma 6 ORM", "Typed queries, singleton client, migration path from db push to migrate dev"],
        ["Database", "SQLite (prototype), PostgreSQL-compatible schema", "Case, assignment, event, notification, template, and email log storage; file permission 0600"],
        ["Integration: email", "Microsoft Graph sendMail via Azure AD client credentials", "Formal notification emails; mock provider when credentials absent"],
        ["Integration: AI", "z-ai-web-dev-sdk chat completions", "GL justification drafting and SBAR handover summaries; PHI-minimised context, never on the critical path"],
        ["Source control", "GitHub private repository (Dalfino/wardflow)", "Code, CI security pipeline, documentation, audit-relevant Git history"],
      ],
    }),
    noteP("Table 1 summarises each architectural layer, its technology choice, and its single responsibility."),

    h2("2.3 Runtime and Delivery"),
    body([
      r("The application runs on Node.js 24 LTS, pinned to "),
      r("24.22.1", { bold: true }),
      r(" via a .nvmrc file in the repository root; this pin exists so that every environment and every auditor can verify the exact runtime, and because the 24.22.1 release was the security patch release that responded to the October 2026 Node.js vulnerability cycle. Day-to-day tooling (installs, script running) uses Bun, while production start uses the Next.js standalone server build. The build script copies static assets into the standalone bundle so the production server runs from a self-contained directory, which keeps the deployment surface small and makes the artefact easy to back up and restore as a unit."),
    ]),
    body("Delivery is currently a direct deploy from the development machine to a single hospital-internal virtual machine, with Git as the system of record. Every production-relevant change is committed with a descriptive message; the Git log doubles as the change history that a reviewer can walk through. A formal staging environment, blue-green deployment, and infrastructure-as-code are registered as phase-1/phase-2 roadmap items in Section 10 rather than pretended into existence."),

    h2("2.4 Boundaries and Explicit Non-Goals"),
    body("Three boundaries are product decisions with compliance consequences and are therefore documented explicitly. First, WardFlow does not write to TrakCare or any clinical system in the MVP; integration is planned through HL7 FHIR interfaces in a later phase, and until then the application is a read-and-coordinate surface fed by human entry. Second, no AI output is ever auto-sent or auto-committed: drafts are clearly labelled, the doctor edits and approves, and the approval is logged as a case event with the acting user. Third, the application avoids storing clinical free text beyond what a workflow needs; patient identity is reduced to a medical record number (MRN) wherever possible, and the patient name field is optional and never sent to the LLM provider. These boundaries keep the application out of the highest-risk regulatory categories for as long as possible while still solving the coordination problem.", { after: 200 }),
  ];
}

function section3() {
  return [
    h1("3. Infrastructure Inventory A to Z"),
    body("This section records the full inventory of the running system: every dependency with its version, every database model and index, every API endpoint, every integration, every secret, and every environment. It is written to be exhaustive on purpose, because the most common failure mode in technical reviews is not a wrong answer but a missing one. Versions and paths cited here can be verified directly in package.json, prisma/schema.prisma, the src/app/api directory, and the .github/workflows directory of the repository."),

    h2("3.1 Application Stack and Dependency Inventory"),
    caption("Table 2: Core application dependencies"),
    dataTable({
      headers: ["Component", "Version (pinned)", "Purpose"],
      widths: [28, 18, 54],
      rows: [
        ["next", "^16.1.1", "Application framework, App Router, API routes, standalone output"],
        ["react / react-dom", "^19.0.0", "UI runtime"],
        ["typescript", "^5", "Static typing across app and API"],
        ["prisma / @prisma/client", "^6.11.1", "ORM; typed data access; migration tooling"],
        ["zod", "^4.0.2", "Schema validation for every mutating API route"],
        ["z-ai-web-dev-sdk", "^0.0.18", "LLM chat completions for GL draft and SBAR handover"],
        ["next-auth", "^4.24.15", "Authentication framework (staged, not yet activated; see 4.1)"],
        ["tailwindcss", "^4 (+ tw-animate-css)", "Styling system"],
        ["Radix UI primitives (35 packages)", "^1.x / ^2.x", "Accessible headless components (dialog, tabs, toast, etc.)"],
        ["@tanstack/react-query", "^5.82.0", "Client data fetching and cache"],
        ["framer-motion", "^12.23.2", "UI animation"],
        ["react-markdown", "^10.1.0", "Safe markdown rendering (no raw HTML by default)"],
        ["date-fns", "^4.1.0", "Date handling for calendar and deadlines"],
        ["sharp", "^0.35.5", "Image processing (also a security-pinned override)"],
        ["uuid", "^11.1.0", "Identifier generation"],
      ],
    }),
    body("Four dependency overrides are declared in package.json to force patched versions of transitive dependencies: prismjs at 1.30.0, js-yaml at 5.5.0, sharp at 0.35.5, and next-auth at 4.24.15. These overrides were introduced during the dependency remediation pass and are retained permanently so that a future transitive resolution cannot silently reintroduce a vulnerable version. The lockfile (package-lock.json) is committed, which makes dependency resolution reproducible and gives reviewers a diffable record of every dependency change."),

    h2("3.2 Runtime, Hosting and Network"),
    caption("Table 3: Runtime and hosting inventory"),
    dataTable({
      headers: ["Item", "Value", "Notes"],
      widths: [26, 26, 48],
      rows: [
        ["Node.js runtime", "24.22.1 (LTS)", "Pinned via .nvmrc; security release tracked under the patch SLA in SECURITY.md"],
        ["Process model", "Single Next.js standalone server (bun server.js or node)", "Production start script writes server.log"],
        ["Reverse proxy", "Caddy listening on :81", "Proxies to localhost:3000; sets Host, X-Forwarded-For, X-Forwarded-Proto, X-Real-IP"],
        ["Database file", "db/custom.db (SQLite)", "File mode 0600; checked by every audit run"],
        ["Deployment target", "Single hospital-internal virtual machine", "Single point of failure; registered as R-08 in the risk register"],
        ["Source repository", "github.com/Dalfino/wardflow (private)", "Five commits at time of writing; history kept clean of secrets"],
        ["Logs", "dev.log / server.log (tee'd stdout)", "Plain-text; structured logging is a phase-1 roadmap item"],
      ],
    }),

    h2("3.3 Data Layer: Models, Indexes, Migrations"),
    body("The prototype database contains eight models. The design principle is a polymorphic Case table with a type discriminator (leave, gl, discharge), a JSON payload column for type-specific fields, and strongly typed satellite tables for people (assignments) and history (events). This keeps the MVP schema small while remaining FHIR-mappable for the later TrakCare integration, since patientMrn maps to Patient.identifier and case types map to FHIR task/service-request concepts."),
    caption("Table 4: Database models and purpose"),
    dataTable({
      headers: ["Model", "Purpose", "Key constraints"],
      widths: [20, 52, 28],
      rows: [
        ["User", "Staff accounts: MO, Specialist, HOD, Nurse, Coordinator, Billing", "Unique email; role string"],
        ["Ward", "Ward registry (name, code)", "Unique name and code"],
        ["Case", "Polymorphic coordination case", "Indexes on (type,status), wardId, createdById"],
        ["CaseAssignment", "Per-person role on a case: owner, cover, reviewer, ack_required, billing, pharmacy, transport, family", "Unique (caseId,userId,role); ackAt/ackById/ackNote"],
        ["CaseEvent", "Append-only audit trail of every case mutation", "Index (caseId,createdAt); never updated or deleted"],
        ["Notification", "In-app notification rows with delivery status", "Index (recipientId,status)"],
        ["Template", "Reusable text templates per case type", "isDefault flag"],
        ["EmailLog", "Formal audit of every outgoing email attempt per recipient", "Indexes on caseId, status, createdAt"],
      ],
    }),
    caption("Table 5: Index inventory"),
    dataTable({
      headers: ["Index", "Table", "Serves"],
      widths: [40, 20, 40],
      rows: [
        ["(type, status)", "Case", "Board and dashboard filtering by workflow and state"],
        ["(wardId)", "Case", "Ward-scoped case lists"],
        ["(createdById)", "Case", "My-cases views"],
        ["(caseId, userId, role) unique", "CaseAssignment", "Duplicate-assignment protection and ack lookups"],
        ["(caseId, createdAt)", "CaseEvent", "Event timeline reads in chronological order"],
        ["(recipientId, status)", "Notification", "Pending-notification counts per user"],
        ["(caseId), (status), (createdAt)", "EmailLog", "Case email history and delivery-failure triage"],
      ],
    }),
    body("Migration approach is deliberately two-stage. In the prototype, schema changes are applied with prisma db push and a seeded database; the seed endpoint (/api/seed) and lib/seed.ts hold deterministic test data so any environment can be rebuilt to a known state. In phase 1, the project moves to prisma migrate dev with committed migration files, followed by the expand-contract pattern for zero-downtime changes: additive migrations first, deploy, then remove old columns in a later migration once no code path reads them. Rollback strategy is Git revert of the application plus restore of the last database backup, as detailed in Section 9.1; this is documented rather than improvised so that recovery under pressure follows a script."),

    h2("3.4 API Surface"),
    body("Every mutating route validates input through shared zod schemas in src/lib/validation.ts before touching the database; no route trusts raw request bodies. Rate limiting is applied per IP per route through the in-memory limiter in src/lib/rate-limit.ts, with a default of 30 requests per minute and a stricter 10 per minute on AI routes, returning HTTP 429 with a Retry-After header. The current user is resolved through the auth helper described in Section 4.1."),
    caption("Table 6: REST API endpoints"),
    dataTable({
      headers: ["Method and route", "Purpose", "Validation / limits"],
      widths: [34, 40, 26],
      rows: [
        ["GET /api/dashboard", "Aggregate stats: counts by type, status, overdue, pending acks", "Rate limited"],
        ["GET /api/cases?filter=all|mine|attention", "List cases with ward and assignment context (eager-loaded, avoiding N+1)", "Rate limited"],
        ["POST /api/cases", "Create case with optional assignments; triggers formal email + CaseEvent", "createCaseSchema; 30/min"],
        ["GET /api/cases/[id]", "Case detail with events and assignments", "Rate limited"],
        ["PATCH /api/cases/[id]", "Status, priority, payload, dueAt updates; appends status_changed event; sends significant-transition emails", "updateCaseSchema; 30/min"],
        ["POST /api/cases/[id]/ack", "Acknowledgement by assigned user; records ackAt, ackById, ackNote", "ackSchema; 30/min"],
        ["GET/POST /api/cases/[id]/events", "Read timeline; append note, escalated, or status events", "addEventSchema; 30/min"],
        ["GET /api/calendar?month=YYYY-MM", "Leave calendar month view", "Rate limited"],
        ["POST /api/ai/gl-draft", "Draft GL clinical justification from case context (MRN only, no patient name)", "glDraftSchema; 10/min"],
        ["POST /api/ai/handover", "SBAR handover summary for covering doctors", "handoverSchema; 10/min"],
        ["GET /api/users, /api/wards", "Reference lists for pickers", "Rate limited"],
        ["POST /api/seed", "Rebuild deterministic demo data (prototype only)", "Prototype only"],
      ],
    }),

    h2("3.5 External Integrations"),
    body([
      r("Microsoft Graph email. ", { bold: true }),
      r("Formal notification emails are sent through Microsoft Graph /sendMail using an Azure AD app registration with client-credentials flow, configured by four environment variables (OUTLOOK_TENANT_ID, OUTLOOK_CLIENT_ID, OUTLOOK_CLIENT_SECRET, OUTLOOK_SENDER_EMAIL). Access tokens are cached in memory until five minutes before expiry. Every send is classified with Outlook categories (WardFlow:case-created, Case:caseId) so threads group correctly in Outlook, and HTTP 202 is treated as success. Critically, email is the formality layer, not the critical path: the sendEmail wrapper never throws into the case-creation flow, and every attempt, success, mock, or failure is written to the EmailLog table per recipient. When Graph credentials are absent, a MockEmailProvider takes over automatically so development and pilot environments make no external calls."),
    ]),
    body([
      r("LLM integration. ", { bold: true }),
      r("Two AI endpoints use z-ai-web-dev-sdk chat completions with thinking disabled: GL justification drafting and SBAR handover summarisation. Both build a tightly scoped context object from case data; both exclude the patient name and send the MRN only; both instruct the model to use [Add: ...] placeholders instead of inventing clinical details; and both record an audit event on the case (with duration and flags, without PHI) after generation. The handover endpoint additionally compiles the case event timeline into compact lines before sending, keeping prompt size bounded. Both endpoints are async-first from the UI's perspective: generation runs in the background and the result appears when ready, so no doctor ever waits on a model."),
    ]),

    h2("3.6 Secrets and Configuration Inventory"),
    caption("Table 7: Environment variables and secrets"),
    dataTable({
      headers: ["Variable", "Scope", "Handling"],
      widths: [30, 22, 48],
      rows: [
        ["DATABASE_URL", "Required", "Points to SQLite file (prototype) or PostgreSQL (phase 2); lives in .env, which is gitignored"],
        ["OUTLOOK_TENANT_ID / CLIENT_ID / CLIENT_SECRET / SENDER_EMAIL", "Optional", "Enable the Graph email provider; secret stays in .env and in the hospital secret store; absence triggers mock mode"],
        ["GITHUB_TOKEN (PAT)", "Developer-local", "Used only for repository operations; stored in .env and personal credential store, never in the repo; gitleaks gate enforces"],
        ["HF_TOKEN", "Developer-local", "Reserved for phase-2 on-premise model downloads (Whisper-class ASR); same handling as the PAT"],
      ],
    }),
    body([
      r("One security event must be recorded here for audit honesty: ", {}),
      r("the GitHub PAT and the Hugging Face token were transmitted through a chat channel during development", { bold: true }),
      r(", which means they must be treated as exposed. They are not present in the repository (verified by gitleaks in CI), but the correct response is rotation before any production use, and that rotation is tracked as risk item R-01 with P0 priority in Section 10. Phase-2 secret management moves application secrets to SOPS with age encryption or an equivalent hospital-approved vault; the principle that no token ever enters Git is already enforced by the CI secret-scanning gate."),
    ]),

    h2("3.7 Environments and Repositories"),
    body("The project currently runs a development environment on the hospital VM (port 3000 behind Caddy on 81) and keeps the canonical source, CI pipeline, and documentation in the private GitHub repository. A staging environment is planned as a phase-1 deliverable so that pilot users never touch a build that has not passed the same checks; the long-term target is environment parity between staging and production, with production differing only in data and secrets. The download/ directory of the development workspace holds UI verification screenshots (desktop, mobile, calendar, GL drafter) that serve as lightweight visual regression evidence in the interim."),

    h2("3.8 Continuous Integration Pipeline"),
    body("The repository carries one workflow, .github/workflows/security-audit.yml, which executes five gates on every push, every pull request, and on a weekly schedule (Monday 01:30 UTC): gitleaks for secret detection, npm audit at high threshold for dependency vulnerabilities, OSV-Scanner for open-source vulnerability database coverage, Semgrep for static security analysis, and Trivy for filesystem and container scanning. A failing gate blocks merge by policy, and the same five gates are runnable locally through scripts/security-audit.sh on the hospital VM without CI access, so an air-gapped audit is always possible. The pipeline's design rationale, its place in the purple-teaming programme, and its phase-2 extensions are described in Section 6.", { after: 200 }),
  ];
}

function section4() {
  return [
    h1("4. Engineering Controls Baseline and Current Status"),
    body("This section maps the engineering controls checklist to what actually exists in WardFlow today. Status values are deliberately blunt: Implemented means the control is in the codebase and verifiable; Partial means some of the control exists but coverage is incomplete; Planned (P1/P2) means it is scheduled in the roadmap (Section 10); and N/A (now) means the control does not apply to the current deployment shape but is expected to become applicable later. This honesty is intentional: an auditor will always find the gaps, and a register that already lists them converts a discovery finding into a managed-risk finding."),

    h2("4.1 Application Security"),
    caption("Table 8: Application security controls"),
    dataTable({
      headers: ["Control", "Status", "Evidence and notes"],
      widths: [24, 14, 62],
      rows: [
        ["Server-side validation", "Implemented", "Every mutating route parses input through zod schemas (lib/validation.ts); free text passes sanitizeText to strip control characters"],
        ["Rate limiting", "Implemented", "Per-IP, per-route in-memory token bucket; 30/min general, 10/min AI; 429 with Retry-After; single-instance limitation tracked as R-04"],
        ["Secret exposure", "Implemented", "Secrets only in gitignored .env; gitleaks gate in CI; .gitignore hardened before first push; PAT stripped from Git config"],
        ["Race conditions", "Partial", "getCurrentUser uses upsert to avoid create races; acknowledgement and status writes are last-write-wins and acceptable at MVP scale; optimistic locking planned with real auth"],
        ["Auth bypass", "Planned (P0)", "Auth is a single-user placeholder (hardcoded demo user) suitable only for the internal prototype; next-auth 4.24.15 is pinned and staged; hospital Entra ID SSO is the target (Section 5.1)"],
        ["IDOR (object-level authz)", "Planned (P0)", "Case endpoints resolve by ID without an ownership check; acceptable only while the tool is single-user and internal; becomes mandatory before multi-user pilot"],
        ["XSS", "Partial", "React automatic escaping; markdown rendered via react-markdown with raw HTML disabled; no dangerouslySetInnerHTML in app code"],
        ["CSRF", "Planned (P1)", "Current API is same-origin JSON without session cookies, which removes the classic CSRF surface; SameSite cookies plus CSRF tokens arrive with next-auth sessions"],
        ["SSRF", "N/A (now)", "No user-supplied URLs are fetched; outbound calls go to fixed Graph and LLM endpoints; re-evaluate when webhooks or link previews are added"],
        ["Webhook verification", "N/A (now)", "No inbound webhooks in MVP; HMAC signature verification is specified for the phase-2 Graph subscription webhooks"],
        ["File upload validation", "Planned (P1)", "No uploads in MVP; voice-note feature will enforce MIME sniffing, size caps, and per-type storage isolation"],
        ["Signed URLs", "Planned (P2)", "Becomes relevant when attachments or exported reports move to object storage"],
        ["Session expiration", "Planned (P1)", "Arrives with next-auth: absolute and idle timeouts tuned to hospital policy (Section 5.1)"],
        ["Security headers", "Planned (P1)", "CSP, HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy to be set at Caddy or middleware; not yet configured and tracked as R-05"],
        ["RLS (row-level security)", "Planned (P2)", "Single-tenant SQLite today; PostgreSQL RLS keyed on department/role lands with the phase-2 database swap"],
        ["Database transactions", "Partial", "Case creation writes case, assignments, event, and email log sequentially; wrapping in prisma.$transaction is a P1 hardening item"],
        ["Idempotency", "Planned (P1)", "POST endpoints currently rely on UI single-fire; idempotency keys for create/ack endpoints before external integrations"],
        ["Least privilege", "Partial", "Roles exist in the data model; server-side role enforcement begins with real auth (P0)"],
        ["Audit log", "Implemented", "Append-only CaseEvent records who, what, when for every mutation; EmailLog records every email attempt; immutability hardening planned (Section 5.4)"],
      ],
    }),

    h2("4.2 Supply Chain"),
    caption("Table 9: Supply chain controls"),
    dataTable({
      headers: ["Control", "Status", "Evidence and notes"],
      widths: [24, 14, 62],
      rows: [
        ["Dependency vulnerability management", "Implemented", "32 findings (2 critical) remediated to zero known; npm audit gate in CI; override pins retained in package.json"],
        ["Lockfile integrity", "Implemented", "package-lock.json committed; installs are reproducible and diffable"],
        ["Runtime patching SLA", "Implemented", "SECURITY.md: critical 24h, high 7d, medium 30d; Node bumped to 24.22.1 within the SLA during the October 2026 cycle"],
        ["SBOM generation", "Planned (P1)", "CycloneDX SBOM to be emitted in CI for every release (Section 5.3)"],
        ["Build provenance", "Planned (P2)", "SLSA-style attestations once a formal release pipeline exists"],
        ["Typosquatting / install policy", "Partial", "No postinstall-script trust; explicit override pins; a written install policy is a P1 documentation item"],
      ],
    }),

    h2("4.3 Reliability and Resilience"),
    caption("Table 10: Reliability controls"),
    dataTable({
      headers: ["Control", "Status", "Evidence and notes"],
      widths: [24, 14, 62],
      rows: [
        ["Graceful degradation", "Implemented", "Email and AI failures never block case flow; providers catch and log; mock provider when Graph is unconfigured"],
        ["Connection pooling", "Implemented", "Prisma client held as a global singleton to survive hot reloads and reuse connections"],
        ["Timeouts", "Partial", "Fetch calls rely on platform defaults today; explicit AbortController timeouts on Graph and LLM calls are a P1 item"],
        ["Retry with exponential backoff", "Planned (P1)", "Email failures are logged, not retried; a bounded retry with jitter is planned for the Graph provider"],
        ["Background jobs / queues", "Planned (P2)", "AI drafting runs inline but asynchronously from the UI; a real queue with DLQ arrives with multi-instance deployment"],
        ["Dead letter queues", "Planned (P2)", "With the queue; email failures already persist in EmailLog as a proto-DLQ"],
        ["Circuit breakers / bulkheads", "Planned (P2)", "For Graph and LLM dependencies when multi-instance (Section 5.8)"],
        ["Load shedding / backpressure", "Planned (P2)", "Rate limiter is the first step; full shedding policy at scale"],
      ],
    }),

    h2("4.4 Data Management"),
    caption("Table 11: Data controls"),
    dataTable({
      headers: ["Control", "Status", "Evidence and notes"],
      widths: [24, 14, 62],
      rows: [
        ["Database indexing", "Implemented", "Seven targeted indexes (Table 5) covering board filters, timelines, and notification counts"],
        ["N+1 query prevention", "Implemented", "Case lists eager-load ward, assignments, and events via Prisma include; no per-row loops in list paths"],
        ["Cache invalidation", "N/A (now)", "No server cache layer; React Query cache is client-side and key-scoped; revisit if a server cache is introduced"],
        ["Migrations", "Partial", "db push in prototype; committed migration files with expand-contract from phase 1 (Section 3.3)"],
        ["Rollback strategy", "Planned (P1)", "Git revert plus database restore; script to be written into the runbook (Section 9.1)"],
        ["Automated backups", "Planned (P0)", "Manual copies today; nightly encrypted backups with 30-day retention are the top operational gap (R-02)"],
        ["Restore testing", "Planned (P1)", "Quarterly restore drill onto a scratch VM, recorded as evidence (Section 9.1)"],
        ["Data retention policy", "Planned (P1)", "Policy defined in Section 7.3; enforcement job and deletion register with phase 1"],
        ["Non-prod data hygiene", "Planned (P1)", "Deterministic synthetic seed data exists; a de-identification rule for any production-derived data is part of the phase-1 data policy"],
      ],
    }),

    h2("4.5 Observability and Operations"),
    caption("Table 12: Observability controls"),
    dataTable({
      headers: ["Control", "Status", "Evidence and notes"],
      widths: [24, 14, 62],
      rows: [
        ["Error capture", "Partial", "try/catch with console.error on all API routes; logs tee'd to dev.log/server.log; Sentry-class aggregation is P1"],
        ["Health checks", "Planned (P1)", "A /api/health endpoint reporting DB reachability and provider configuration"],
        ["Structured logging", "Planned (P1)", "JSON logs with correlation IDs and PHI redaction (Section 5.2)"],
        ["Alerting", "Planned (P1)", "CI failures notify through GitHub; runtime alerting (error spikes, queue growth, disk) lands with the monitoring stack"],
        ["Metrics / SLOs", "Planned (P2)", "Latency and availability objectives defined once multi-instance deployment exists"],
        ["Cost monitoring (AI / DB)", "Planned (P1)", "AI usage is already rate-limited and duration-logged per call; cost aggregation and per-user quotas in phase 1"],
      ],
    }),

    h2("4.6 Testing"),
    caption("Table 13: Testing controls"),
    dataTable({
      headers: ["Control", "Status", "Evidence and notes"],
      widths: [24, 14, 62],
      rows: [
        ["Functional verification", "Partial", "All flows browser-verified with screenshots (desktop and mobile) stored under download/; not repeatable automation"],
        ["Input validation tests", "Partial", "Zod schemas act as executable contracts; dedicated unit tests for validators are P1"],
        ["End-to-end testing", "Planned (P1)", "Playwright suite covering create, assign, ack, status, email log, and AI draft flows"],
        ["Contract testing", "Planned (P1)", "OpenAPI specification for the API surface; Graph email contract verified against a mock tenant"],
        ["Accessibility testing", "Planned (P1)", "Radix primitives provide the semantic base; a WCAG 2.1 AA audit with keyboard-only and screen-reader passes is scheduled"],
        ["Mobile browser testing", "Partial", "Mobile layouts verified on small viewports in development; a device-matrix pass is part of P1 accessibility work"],
        ["Load / soak testing", "Planned (P2)", "k6 scripts simulating morning login and board refresh peaks before hospital-wide rollout"],
      ],
    }),

    h2("4.7 Deployment and Release"),
    caption("Table 14: Deployment controls"),
    dataTable({
      headers: ["Control", "Status", "Evidence and notes"],
      widths: [24, 14, 62],
      rows: [
        ["Versioned change history", "Implemented", "Git history with descriptive commits; every security change documented (e.g., the 32-vulnerability remediation commit)"],
        ["Staging environment", "Planned (P1)", "Section 3.7; pilot users should never receive an unvetted build"],
        ["Feature flags", "Planned (P1)", "Needed to pilot AI features per department without code deploys"],
        ["Zero-downtime deployment", "Planned (P2)", "Single instance today; blue-green or rolling with the multi-instance phase"],
        ["Rollback strategy", "Planned (P1)", "Revert plus restore drill documented in the runbook"],
      ],
    }),

    h2("4.8 AI-Specific Governance"),
    caption("Table 15: AI governance controls"),
    dataTable({
      headers: ["Control", "Status", "Evidence and notes"],
      widths: [24, 14, 62],
      rows: [
        ["PHI minimisation in prompts", "Implemented", "MRN only; patient name never enters LLM context; prompts verified by code inspection in both AI routes"],
        ["Human approval of output", "Implemented", "Drafts are labelled as drafts; the doctor edits and submits; approval recorded as a case event"],
        ["Hallucination guardrails", "Implemented", "System prompts require [Add: ...] placeholders instead of invented facts; unknowns must read Unknown - check chart"],
        ["AI usage audit", "Implemented", "Every generation writes a case event with duration and flags; no PHI in the event payload"],
        ["Prompt injection defence", "Partial", "Case context is JSON-encoded and instructions are role-separated; full treatment of indirect injection via free-text fields is specified in Section 5.7"],
        ["Prompt / model versioning and evals", "Planned (P1)", "Versioned prompts with a regression eval set of representative cases before any model or prompt change"],
        ["Rate limits on AI endpoints", "Implemented", "10 requests per minute per IP on both AI routes"],
      ],
    }),
    noteP("Statuses in Tables 8-15 reflect the codebase and CI pipeline at the time of writing and are intended to be reviewed at each quarterly documentation cycle."),
  ];
}

module.exports = { section1, section2, section3, section4 };
