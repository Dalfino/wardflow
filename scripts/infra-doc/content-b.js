// Sections 5-10: Missed domains, Security pipeline, PDPA, EMRAM/HIMSS, Runbooks, Risk register
const { h1, h2, h3, body, r, bullet, caption, noteP, dataTable } = require("./lib");

function section5() {
  return [
    h1("5. Beyond the Baseline: Domains the Checklist Missed"),
    body("The baseline checklist in Section 4 is strong on application mechanics but, like most engineering checklists, it under-weights identity, governance, clinical context, and evidence. This section records the eleven domains that are most commonly missed and that matter disproportionately for a hospital application, each with why it matters here and a concrete recommendation. These are the difference between an application that is hard to break and an application that can survive a HIMSS review, a PDPA audit, and five years of operational reality."),

    h2("5.1 Identity and Access Depth"),
    body("Authentication is not one checkbox; it is a lifecycle. The hospital already runs Microsoft Entra ID, so the correct target is SSO with the hospital tenant, enforced MFA, and group-based role mapping to WardFlow's existing role strings, rather than local passwords. Sessions need an idle timeout short enough for shared ward computers (fifteen minutes is a common clinical setting) and an absolute timeout, plus a visible logout. Access recertification must be quarterly: a department head confirms each active account, and leavers are deprovisioned through the hospital offboarding checklist, not memory. Finally, define break-glass access now, before it is needed: an emergency elevated account, stored sealed, whose every use triggers an alert and a next-day review."),

    h2("5.2 Observability Depth: Tracing, SLOs, and Log Hygiene"),
    body("Error monitoring and structured logging are the baseline; the next layer is correlation IDs propagated from the edge (Caddy request ID) through every log line and every outbound Graph or LLM call, so one user action can be reconstructed end to end. Above that sit service level objectives: define availability and latency targets for the board and the acknowledgement flow, and an error budget that gates risky changes. Log hygiene is a compliance control, not a nicety: logs must be scrubbed of patient names and MRNs at write time (allow-list fields, never deny-list regexes), because logs are the most commonly over-shared artefact in a review, and once PHI enters a log pipeline it propagates to every place logs go."),

    h2("5.3 Supply-Chain Assurance Beyond Vulnerability Scanning"),
    body("Vulnerability scanning answers is a known bad version present; it does not answer where did this artefact come from and who built it. Close that gap with a CycloneDX SBOM emitted in CI for every release and stored as an artefact, so that when the next ecosystem-wide incident lands (as the npm package-hijack waves of 2025-2026 did) the blast-radius question is answered from a file in minutes rather than an afternoon of forensics. Add SLSA-style build provenance when a formal release pipeline exists. Finally, protect the pipeline itself: restrict workflow-file changes to administrators, give CI tokens minimal permissions and short lifetimes, and require review on the security workflow, because a poisoned pipeline executes with all the trust of the repository and none of the scrutiny."),

    h2("5.4 Cryptographic Management and Audit-Integrity Hardening"),
    body("Two integrity questions decide whether an audit trail survives adversarial review: can timestamps be trusted, and can history be rewritten. Time trust comes from verified NTP synchronisation on the host, recorded as evidence. History trust comes from making the append-only claim mechanically true rather than aspirational: in the phase-2 PostgreSQL deployment, revoke UPDATE and DELETE privileges on the case_event and email_log tables from the application role, so even a compromised application cannot rewrite history without a separate privileged credential. As a further step, add hash chaining to CaseEvent (each event stores the hash of the previous one), which makes tampering detectable and is inexpensive to implement now that the event log is the spine of the system. Key management completes the picture: a written rotation schedule for the Graph secret and any signing keys, with the next rotation date tracked like a maintenance item."),

    h2("5.5 Data-Governance Lifecycle"),
    body("Most applications treat privacy as a setting; a hospital application must treat it as a lifecycle. Before any feature that touches new categories of personal data, run a short Data Protection Impact Assessment (DPIA) and file it in the evidence register. Maintain a register of data processors with signed Data Processing Agreements (Microsoft for Graph email; the LLM provider, with a no-training-on-inputs confirmation and data-residency clause). Confirm data residency: the M365 tenant should process mail in-region, and the application database stays on the hospital VM by design. Keep production data out of non-production environments; the synthetic seed data that exists today is the correct pattern, and the rule should be written down so it survives team changes. And write the breach playbook before the breach: detection, containment, assessment of scope, notification to the Personal Data Protection Department within the statutory window, and patient communication, with named roles (Section 7.4)."),

    h2("5.6 Clinical Safety Management"),
    body("A coordination tool sits lower on the clinical-risk ladder than a decision-support tool, but it is still on the ladder: a missed covering-doctor notification has a patient-safety pathway. The mature answer, modelled on the UK DCB0129/0160 standards, is lightweight here: appoint a clinical safety officer (a senior clinician, not an engineer), maintain a hazard log where each workflow's failure modes (notification not acknowledged, handover summary inaccurate, deadline missed) are recorded with severity and mitigation, and route any incident with a patient-safety dimension into the hospital's existing incident-reporting governance. The SBAR handover feature especially deserves this treatment: its prompt engineering, its Unknown - check chart rule, and the doctor-approves workflow are hazard mitigations, and the hazard log is where that reasoning is preserved for reviewers."),

    h2("5.7 AI Governance Depth"),
    body("The baseline covers prompt injection and PHI minimisation; depth adds lifecycle control. Version prompts like code, with a regression eval set of representative cases (a GL with sparse data, a handover with a long timeline, an adversarial note containing ignore-your-instructions text) that must pass before any prompt or model change ships. Treat free-text fields (doctor notes, case titles) as untrusted input that will be interpolated into prompts: delimit them explicitly, instruct the model that text inside the delimiters is data and never instructions, and scan outputs before display. Record the model identity and version in each audit event so that any future quality question can be traced to the exact generation stack. Confirm the provider's retention and training posture contractually, and add per-user AI cost quotas with anomaly alerting, because unbounded AI spend is an operational risk that arrives quietly."),

    h2("5.8 Resilience Patterns at the Next Scale"),
    body("The single-instance deployment makes classical resilience patterns premature, but the design should anticipate them. Plan circuit breakers on the Graph and LLM clients so a provider outage degrades to mock behaviour instead of hanging requests. Plan bulkheads so AI traffic cannot exhaust the connections serving the board. Expect the thundering herd: every doctor opens the board at 08:00, so cache warm-up or staggered refresh matters more than raw throughput. Define load-shedding order explicitly: acknowledgement writes outrank reads, reads outrank AI drafting, and AI drafting is shed first. Writing the shedding order down now means the decision is made calmly rather than during an incident."),

    h2("5.9 Capacity and Performance Engineering"),
    body("Load testing (already in the baseline) measures whether the system survives today; capacity planning answers whether it survives next year. Model the drivers: cases per day per ward, event volume per case, email volume, and AI calls per doctor, then translate into database growth (the event log grows monotonically and dominates) and set a disk-growth alert threshold. Add cursor-based pagination to the case list before the dataset makes offset pagination visibly slow. Cap request body sizes at the proxy. And run a soak test, not just a spike test, because slow leaks (the in-memory rate limiter's map, log files) only appear over hours."),

    h2("5.10 Engineering Process and Governance"),
    body("Process controls are what reviewers examine when they want to know whether good practices are systematic or accidental. Adopt Architecture Decision Records (ADRs): one short document per significant decision (SQLite-first, polymorphic case table, email as a non-critical formality layer), stored in the repository, so future engineers inherit reasoning rather than folklore. Run blameless postmortems for incidents with a written template and a tracked action list. Align releases with the hospital's change management: for production changes, a lightweight change record referencing the Git commit and the CI run. Enforce segregation of duties where it counts: the person who merges a security-relevant change should not be the only person who deploys it. And hold a quarterly access and documentation review where this master document itself is versioned and re-attested."),

    h2("5.11 Business Continuity Formalisation"),
    body("Disaster recovery (Section 9) covers procedures; continuity covers the business answer. Define RTO and RPO per component now, even though the answers are modest at current scale, because the numbers force honest conversations: for the coordination board, a 4-hour RTO with a 24-hour RPO (nightly backup) is defensible while the fallback is the pre-WardFlow paper and WhatsApp process, which must be documented as the degraded-mode operating procedure rather than assumed. The single-VM deployment is the accepted trade-off for the pilot and is registered as a risk (R-08); the continuity answer, not just the technical answer, is what a reviewer wants to see.", { after: 200 }),
  ];
}

function section6() {
  return [
    h1("6. Security Posture and Automated Auditing"),
    body("WardFlow's security posture is built on one assumption: vulnerabilities in the tooling ecosystem are a permanent condition, not an event. The 2025-2026 period alone supplied the evidence, from the Node.js Brotli RCE (CVE-2026-111497, CVSS 9.8) to the React/Next.js remote-code-execution disclosures, the npm qix/chalk account hijack affecting packages downloaded billions of times weekly, the Shai-Hulud npm worm, and the PHP2Shell campaign that turned 22.6 million exposed hosts into attack surface. The healthcare sector is a preferred target precisely because record access monetises well; 772 healthcare record breaches were recorded in 2025 alone. The posture therefore prioritises speed of detection and patch over the illusion of a permanently clean tree."),

    h2("6.1 The Automated Audit Pipeline"),
    caption("Table 16: Audit gates and cadence"),
    dataTable({
      headers: ["Gate", "Tool", "Trigger", "Purpose"],
      widths: [18, 18, 24, 40],
      rows: [
        ["Secret detection", "gitleaks", "Push, PR, weekly", "No credential ever enters the repository"],
        ["Dependency audit", "npm audit (high threshold)", "Push, PR, weekly", "Known vulnerable package versions block merge"],
        ["OSV scanning", "OSV-Scanner", "Push, PR, weekly", "Cross-database vulnerability coverage including transitive dependencies"],
        ["Static analysis", "Semgrep", "Push, PR, weekly", "Code-level weakness patterns and PHI-leak-shaped sinks"],
        ["Filesystem/container scan", "Trivy", "Push, PR, weekly", "Scans the build artefact, not just the manifest"],
        ["Local mirror", "scripts/security-audit.sh", "On demand", "All five gates runnable on the hospital VM without CI access"],
      ],
    }),
    body("Patch discipline is codified in SECURITY.md: critical or actively-exploited findings are patched or mitigated within 24 hours, high within 7 days, medium within 30 days. The standard is demonstrably achievable: the October 2026 Node.js Brotli advisory went from publication to a patched, pinned runtime (24.22.1) in the same week. Remediation history is preserved in the Git log, which doubles as evidence for reviewers."),

    h2("6.2 Purple Teaming Programme"),
    body("Scanning finds known weaknesses; emulation tests whether detections and responses actually work. The security/purple-team-playbook.md defines seven MITRE ATT&CK-mapped emulations (T1 through T7) that pair red-side execution with blue-side detection expectations: for example, credential-material exposure (an accidental .env commit is simulated and must be caught by gitleaks), dependency confusion, and malicious-model supply risk. The programme's model-provenance policy is particularly healthcare-relevant: when phase-2 on-premise models are pulled from Hugging Face, only safetensors-format artefacts from verified organisations are permitted, because pickle-based model files are arbitrary-code-execution vectors. Phase-2 extensions add Nuclei templates for the running service, custom Semgrep rules that flag PHI-shaped strings in log calls, and detection-engineering review after each weekly run so that a missed emulation becomes a new alert rather than a lesson noted in a document."),

    h2("6.3 What Reviewers Should Ask, and Where the Answers Live"),
    body("A reviewer auditing this posture should ask four questions. First, are the gates actually blocking? Answer: the workflow fails the build on any gate, and the local mirror proves the gates run without CI. Second, is the patch record verifiable? Answer: Git history and SECURITY.md, cross-referenced by date. Third, is the audit trail itself trustworthy? Answer: append-only by application design today, with database-level enforcement and hash chaining planned in Section 5.4. Fourth, what happens when a gate finds something? Answer: the SLA table in SECURITY.md, with severity-driven clocks. All four answers are in the repository, which is the point: the security programme is designed to be auditable by a stranger.", { after: 200 }),
  ];
}

function section7() {
  return [
    h1("7. Data Protection and PDPA Compliance"),
    body("WardFlow processes personal data of staff (names, roles, emails, schedules) and patient-adjacent data (MRNs, case titles that may reference conditions, deadlines) in Malaysia, so the Personal Data Protection Act 2010 as amended in 2024 is the governing law. The 2024 amendments matter operationally: they introduce mandatory breach notification to the Personal Data Protection Department (within 72 hours of becoming aware of a notifiable breach), formalise the appointment of a Data Protection Officer for data-intensive processors, and strengthen the security and data-processor-contract obligations. This section maps the Act's principles to concrete controls."),

    h2("7.1 Principle-by-Principle Mapping"),
    caption("Table 17: PDPA principles mapped to WardFlow controls"),
    dataTable({
      headers: ["Principle", "WardFlow control", "Status"],
      widths: [24, 56, 20],
      rows: [
        ["General (consent and purpose)", "Case creation states purpose implicitly (coordination); data collected is limited to what the three workflows need; patient data limited to MRN plus what a case requires", "Implemented"],
        ["Notice and choice", "In-app notice for staff users; patient data is entered by treating staff under hospital purposes, not by patients directly", "Partial; notice text P1"],
        ["Disclosure", "No third-party disclosure except processors (Microsoft for email, LLM provider for drafting) under agreement; no patient names sent to processors", "Implemented"],
        ["Security", "Controls in Sections 4-6; access control hardening with Entra ID SSO is P0/P1", "Partial"],
        ["Retention", "Retention schedule in 7.3; enforcement job planned", "Planned (P1)"],
        ["Data integrity", "Append-only event log; zod validation; upsert idempotence", "Implemented"],
        ["Access and correction", "Staff can view their own data through profile surfaces; a formal access/correction request procedure routes through the DPO", "Planned (P1)"],
        ["Breach notification (2024)", "Playbook in 7.4 with 72-hour clock and named roles", "Planned (P0)"],
        ["Data portability (2024)", "Case data exportable as JSON/CSV from the database on request via the DPO", "Feasible on request"],
      ],
    }),

    h2("7.2 Data Minimisation in Practice"),
    body("Minimisation is enforced in code, not just policy. The GL drafting and handover endpoints construct their LLM context from an explicit allow-list of fields; the patient name is never among them, and the prompts instruct the model to exclude names from output. The audit events for AI calls record metadata only (duration, whether a doctor note was provided). The MRN field is validated as alphanumeric-with-dashes, which structurally prevents free-text identifiers from smuggling richer identity data. Where the product could have stored full clinical documents, it stores a payload scoped to the workflow (insurer, procedure, indication, cost). These are small decisions, but they are the ones an auditor can verify by reading two files, and they compound into a defensible minimisation posture."),

    h2("7.3 Retention Schedule"),
    caption("Table 18: Retention schedule by data class"),
    dataTable({
      headers: ["Data class", "Retention", "Disposition"],
      widths: [34, 26, 40],
      rows: [
        ["Cases and case events (patient-adjacent)", "7 years after case closure, aligned with the hospital medical-record policy [confirm with records office]", "Archived export, then deletion of active rows"],
        ["Email logs", "24 months", "Automatic purge; summary counts retained"],
        ["AI audit events", "24 months", "Purge with email logs; aggregates retained"],
        ["Staff account data", "Duration of employment plus 12 months", "Deidentified for statistics, then deleted"],
        ["Application logs", "90 days", "Rotation and purge"],
      ],
    }),
    body("The schedule above is the policy of record; the enforcement job that walks it (and the deletion register that evidences it) is a phase-1 deliverable. Retention decisions are deliberately aligned with the hospital's existing medical-record retention practice so that WardFlow never becomes the system with the longest memory in the building.", { after: 80 }),

    h2("7.4 Breach Notification Playbook"),
    body("The playbook is short enough to execute under stress. Detect: any gate, alert, or staff report starts the clock at the moment of awareness. Contain: revoke implicated credentials, isolate the VM if needed, preserve logs and the event trail for forensics. Assess: with the DPO, determine scope and whether personal data was compromised; the append-only logs are the primary evidence source. Notify: the Personal Data Protection Department within 72 hours for notifiable breaches, and affected individuals where the assessment requires, using hospital communications templates. Recover and review: restore, run a blameless postmortem within five working days, and register corrective actions in the risk register. The named roles (DPO, technical lead, communications owner) are placeholders to be filled with the hospital's standing appointments before pilot.", { after: 200 }),
  ];
}

function section8() {
  return [
    h1("8. EMRAM Stage 7 and HIMSS Review Readiness"),
    body("The HIMSS Electronic Medical Record Adoption Model (EMRAM) stages hospital digital maturity; Stage 7 characterises a paperless environment with closed-loop processes, clinical decision support with variance and compliance reporting, and data-driven care improvement, all backed by a mature privacy and security risk management programme. WardFlow is not the EMR and does not carry the hospital's Stage 7 certification by itself; TrakCare does. What WardFlow does is remove the residual paper and untracked-communication processes (leave memos, GL chasers, discharge phone trees) that Stage 7 assessors specifically probe for when they walk a ward, and it produces the audit and measurement evidence that the assessment methodology rewards. This section is written so that when the hospital's assessors or internal governance ask the app-level questions, the answers are one lookup away."),

    h2("8.1 What Assessors Probe and Where WardFlow Answers"),
    caption("Table 19: Assessor question to WardFlow evidence"),
    dataTable({
      headers: ["Assessor probe", "WardFlow answer", "Evidence location"],
      widths: [30, 42, 28],
      rows: [
        ["Are coordination processes paperless and closed-loop?", "All three workflows are digital with explicit acknowledgement (ackAt, ackById) and escalation states; no paper artefact remains in the loop", "Case/CaseAssignment models; UI flows"],
        ["Is every action attributable?", "Append-only CaseEvent records actor, type, payload, timestamp for every mutation; email trail per recipient", "CaseEvent, EmailLog tables"],
        ["Can the process be measured for improvement?", "Dashboard aggregates by type, status, overdue, and pending acknowledgement; event timestamps enable cycle-time analysis", "/api/dashboard; event log"],
        ["Is AI use governed and human-supervised?", "PHI-minimised prompts, draft-only outputs, doctor approval recorded, AI usage audited with model and duration", "AI routes; Section 4.8"],
        ["Is there a security risk management programme?", "Five-gate automated audit, patch SLAs, purple-team emulation, risk register with owners", "CI workflow; SECURITY.md; Section 10"],
        ["Is privacy managed to PDPA?", "Principle mapping, retention schedule, breach playbook, DPIA practice", "Section 7 and evidence register"],
        ["Does it interoperate?", "MRN-keyed records and FHIR-mappable fields; TrakCare FHIR R4 integration planned as a phased gateway", "Schema design; roadmap Section 10"],
      ],
    }),

    h2("8.2 Audit Trail Specification"),
    body("The audit trail deserves its own specification because it is the artefact every reviewer weights most heavily. Each CaseEvent row captures: the acting user (actorId, nullable only for system actions), the event type (created, status_changed, ack, note, assignment_added, escalated), a JSON payload with the change particulars (from and to states, note text, AI metadata), and a server-side timestamp from the database clock. Rows are never updated or deleted by application code; the phase-2 database role revokes UPDATE and DELETE on the table outright, and hash chaining (each event embedding the previous event's hash) is specified in Section 5.4 to make tampering detectable. Email adds a second, independent trail: every formal notification attempt, successful or failed, is a permanent EmailLog row with recipient, category, provider, and error. Together these give assessors the two properties they test for: completeness (every state change is an event) and immutability (history cannot be quietly rewritten)."),

    h2("8.3 Evidence Register"),
    caption("Table 20: Evidence artefact register"),
    dataTable({
      headers: ["Artefact", "Owner", "Cadence", "Location"],
      widths: [34, 20, 14, 32],
      rows: [
        ["This master document", "Technical lead", "Quarterly", "docs/ in repository; download/ distribution copy"],
        ["CI security audit runs", "Technical lead", "Every push and weekly", "GitHub Actions history"],
        ["Local audit run logs", "Technical lead", "Ad hoc and pre-review", "Hospital VM, scripts/security-audit.sh output"],
        ["Purple-team exercise records", "Technical lead", "Quarterly", "security/purple-team-playbook.md plus run notes"],
        ["Git change history", "All developers", "Continuous", "Repository"],
        ["Backup and restore drill records", "Operations", "Quarterly", "Runbook Section 9.1 appendices [to be created]"],
        ["DPIA files", "DPO with technical lead", "Per new data feature", "Evidence folder [to be created]"],
        ["Access recertification records", "Department heads", "Quarterly", "Hospital governance [to be created]"],
        ["Staff training records", "Nurse educator / IT", "Per onboarding cohort", "Hospital LMS [to be created]"],
        ["Risk register (Section 10)", "Technical lead", "Monthly review", "This document, versioned"],
      ],
    }),
    body("Artefacts marked [to be created] are honest placeholders: the technical artefacts exist today, and the organisational artefacts (DPIAs, recertifications, training records) are created as the pilot grows, each with a named owner and cadence so the register converts directly into a checklist for the next documentation cycle.", { after: 200 }),
  ];
}

function section9() {
  return [
    h1("9. Operational Runbooks: Backup, Disaster Recovery and Incident Response"),

    h2("9.1 Backup and Restore"),
    body("Backup procedure (nightly, once automated in P0): stop writes or use SQLite's online backup semantics, copy the database file to encrypted storage on a separate host, verify the copy by opening it and counting the case_event rows, and record the run in the backup log with date, size, and row counts. Retention follows Table 18 with a 30-day operational window. Restore procedure: provision or select the target, stop the application, place the verified backup, restart, and validate by checking the dashboard aggregates against the recorded counts from backup time. A quarterly restore drill onto a scratch VM converts this paragraph from documentation into practised capability, and the drill record is filed in the evidence register. Until automation lands, the manual equivalent of this procedure is the documented interim control, and its absence of automation is registered as risk R-02."),

    h2("9.2 Disaster Recovery"),
    body("Recovery objectives at current scale: RTO 4 hours for the coordination board, RPO 24 hours matching the nightly backup cadence. The recovery procedure is deliberately short because the deployment is a single artefact: rebuild or select a VM, install the pinned Node runtime from .nvmrc, clone the repository, restore the database backup, restore the .env secrets from the hospital secret store, run the five local audit gates, and repoint Caddy. The degraded-mode operating procedure, equally important, is the pre-WardFlow process: paper leave memos and the WhatsApp discharge coordination tree, executed by the charge nurse and coordinators until the board returns; this procedure must be attached to the ward's existing contingency folder so that it exists independently of this document. The single-VM topology is the accepted pilot trade-off (R-08); multi-instance with PostgreSQL and replicated backups is the phase-2 answer, at which point RPO tightens with backup frequency rather than architecture change."),

    h2("9.3 Incident Response"),
    body("Severity levels mirror the patch SLAs: Sev-1 is active exploitation or patient-data exposure (respond within 1 hour, all hands, hospital IT security engaged immediately); Sev-2 is a security-relevant fault without confirmed data exposure (respond same day); Sev-3 is operational degradation (next working day). The response sequence is the standard five: detect, triage severity, contain (revoke credentials, isolate host, disable the implicated feature flag), eradicate and recover (patch, restore, verify through the audit gates), and review. Every Sev-1 and Sev-2 incident receives a blameless postmortem within five working days using a standing template (timeline, impact, root cause, contributing factors, action items with owners), and the actions flow into the risk register so that the same lesson is not learned twice. Security incidents additionally trigger the PDPA breach assessment in Section 7.4, which runs in parallel, not in sequence, because the 72-hour notification clock does not wait for the technical postmortem.", { after: 200 }),
  ];
}

function section10() {
  return [
    h1("10. Risk Register and Remediation Roadmap"),

    h2("10.1 Consolidated Risk Register"),
    caption("Table 21: Risk register"),
    dataTable({
      headers: ["ID", "Risk", "Likelihood", "Impact", "Mitigation", "Target"],
      widths: [6, 30, 12, 12, 28, 12],
      rows: [
        ["R-01", "Developer tokens exposed via chat channel during development", "High", "High", "Rotate GitHub PAT and HF token before any production use; verify no repository presence via gitleaks", "P0"],
        ["R-02", "No automated backups; manual copies only", "Medium", "High", "Nightly encrypted backup with verification and 30-day retention; quarterly restore drills", "P0"],
        ["R-03", "Authentication is a single-user placeholder", "High", "High", "Activate next-auth with hospital Entra ID SSO and MFA; server-side role enforcement; object-level authorisation on all case routes", "P0"],
        ["R-04", "In-memory rate limiter is single-instance and resets on restart", "Medium", "Medium", "Acceptable at pilot scale; move to Redis-backed buckets at multi-instance", "P2"],
        ["R-05", "No security headers (CSP, HSTS, X-Frame-Options)", "Medium", "Medium", "Configure at Caddy or Next.js middleware; verify with an online header scan", "P1"],
        ["R-06", "No runtime monitoring, alerting, or structured logging", "Medium", "Medium", "Structured logs with PHI scrubbing, error aggregation, health checks, disk/queue alerts", "P1"],
        ["R-07", "No staging environment; pilots may receive unvetted builds", "Medium", "Medium", "Stand up staging with parity; promote via CI checks only", "P1"],
        ["R-08", "Single-VM single-instance topology (SPOF)", "Medium", "Medium", "Documented degraded-mode procedure; multi-instance with PostgreSQL at phase 2", "P2"],
        ["R-09", "Free-text fields are untrusted input to LLM prompts (indirect injection)", "Low", "Medium", "Delimit untrusted fields, data-not-instruction rules, output review; regression evals with adversarial cases", "P1"],
        ["R-10", "Audit trail immutability enforced only by application convention", "Low", "High", "DB-level privilege revocation on event tables plus hash chaining in PostgreSQL", "P2"],
      ],
    }),

    h2("10.2 Remediation Roadmap"),
    body([
      r("Priority 0 (before any multi-user pilot): ", { bold: true }),
      r("rotate the exposed tokens; automate backups; activate Entra ID SSO with role enforcement and object-level authorisation; write the breach playbook into the hospital's incident structure. These four items close every High-likelihood or High-impact gap that stands between the prototype and a defensible pilot."),
    ]),
    body([
      r("Priority 1 (before hospital-wide rollout): ", { bold: true }),
      r("staging environment; security headers; structured logging with PHI scrubbing and alerting; health checks; Playwright end-to-end suite; OpenAPI contract; prompt versioning with regression evals; retention enforcement job; DPIA practice and processor agreements; accessibility audit; capacity model and cursor pagination."),
    ]),
    body([
      r("Priority 2 (scale and integration): ", { bold: true }),
      r("PostgreSQL with row-level security; multi-instance deployment with queues, dead-letter queues, circuit breakers, and blue-green releases; Redis-backed rate limiting; SBOM and build provenance in a formal release pipeline; hash-chained audit events with database-level immutability; TrakCare FHIR R4 gateway; on-premise voice models under the safetensors-only provenance policy; Monte Carlo scenario analysis for capacity and cost planning."),
    ]),
    body("The roadmap's ordering principle is trust before features: every P0 item removes a reason a reviewer, an auditor, or a doctor would hesitate; the P1 items make the system legible to reviewers; and the P2 items buy scale and integration. Progress against this register is reviewed monthly by the technical lead, and this document is re-issued quarterly with updated statuses so that it remains the authoritative A-to-Z record of what WardFlow is, how it is protected, and what comes next.", { after: 120 }),
  ];
}

module.exports = { section5, section6, section7, section8, section9, section10 };
