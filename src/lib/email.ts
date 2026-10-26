import { db } from "@/lib/db";

/**
 * Email service — formal notification emails via Microsoft Outlook.
 *
 * Architecture:
 * - `EmailProvider` interface with two implementations:
 *   1. `GraphEmailProvider` — Microsoft Graph API /sendMail using Azure AD
 *      client-credentials (app registration). Configure via env vars:
 *        OUTLOOK_TENANT_ID, OUTLOOK_CLIENT_ID, OUTLOOK_CLIENT_SECRET,
 *        OUTLOOK_SENDER_EMAIL (shared mailbox, e.g. wardflow@hospital.my)
 *   2. `MockEmailProvider` — dev/pilot mode: logs the email to the EmailLog
 *      table, visible in the UI. No external calls. Default when Graph env
 *      vars are absent.
 *
 * Design principles:
 * - Emails are the FORMALITY LAYER (mandatory paper trail), never the
 *   critical path. Every send is logged; failures are logged, never thrown
 *   into the case-creation flow.
 * - Every email gets an audit row: who, what, when, status, provider, error.
 * - Templates are code-side for MVP; move to DB templates in phase 2.
 */

export interface EmailRecipient {
  email: string;
  name: string;
  role: string;
}

export interface OutgoingEmail {
  to: EmailRecipient[];
  subject: string;
  bodyHtml: string;
  bodyText: string;
  /** Optional case reference for threading + audit */
  caseId?: string;
  category: string;
}

export interface EmailSendResult {
  status: "sent" | "mocked" | "failed";
  provider: string;
  error?: string;
}

export interface EmailProvider {
  readonly name: string;
  send(email: OutgoingEmail): Promise<EmailSendResult>;
}

// ---------------------------------------------------------------------------
// Microsoft Graph provider
// ---------------------------------------------------------------------------

interface TokenCache {
  token: string;
  expiresAt: number;
}

let graphTokenCache: TokenCache | null = null;

class GraphEmailProvider implements EmailProvider {
  readonly name = "microsoft-graph";

  private tenantId: string;
  private clientId: string;
  private clientSecret: string;
  private sender: string;

  constructor() {
    this.tenantId = process.env.OUTLOOK_TENANT_ID || "";
    this.clientId = process.env.OUTLOOK_CLIENT_ID || "";
    this.clientSecret = process.env.OUTLOOK_CLIENT_SECRET || "";
    this.sender = process.env.OUTLOOK_SENDER_EMAIL || "";
  }

  private async getAccessToken(): Promise<string> {
    // Reuse cached token until 5 min before expiry
    if (graphTokenCache && graphTokenCache.expiresAt > Date.now() + 5 * 60_000) {
      return graphTokenCache.token;
    }

    const tokenUrl = `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`;
    const params = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      scope: "https://graph.microsoft.com/.default",
      grant_type: "client_credentials",
    });

    const res = await fetch(tokenUrl, {
      method: "POST",
      body: params,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });

    if (!res.ok) {
      throw new Error(`Graph token request failed: ${res.status}`);
    }

    const data = await res.json();
    graphTokenCache = {
      token: data.access_token,
      expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
    };
    return graphTokenCache.token;
  }

  async send(email: OutgoingEmail): Promise<EmailSendResult> {
    try {
      const token = await this.getAccessToken();
      const sendMailUrl = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(this.sender)}/sendMail`;

      const res = await fetch(sendMailUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            subject: email.subject,
            body: { contentType: "HTML", content: email.bodyHtml },
            toRecipients: email.to.map((r) => ({
              emailAddress: { address: r.email, name: r.name },
            })),
            // Thread by case so replies group in Outlook
            ...(email.caseId
              ? {
                  conversationId: undefined,
                  categories: [`WardFlow:${email.category}`, `Case:${email.caseId}`],
                }
              : {}),
          },
          saveToSentItems: true,
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        // 202 is success for sendMail; anything else is an error
        if (res.status !== 202) {
          return { status: "failed", provider: this.name, error: `HTTP ${res.status}: ${errText.slice(0, 200)}` };
        }
      }

      return { status: "sent", provider: this.name };
    } catch (e: any) {
      return { status: "failed", provider: this.name, error: String(e?.message || e) };
    }
  }
}

// ---------------------------------------------------------------------------
// Mock provider (dev / pilot mode)
// ---------------------------------------------------------------------------

class MockEmailProvider implements EmailProvider {
  readonly name = "mock";

  async send(_email: OutgoingEmail): Promise<EmailSendResult> {
    // Deliberate tiny delay to simulate network latency (keeps behaviour realistic)
    await new Promise((r) => setTimeout(r, 50));
    return { status: "mocked", provider: this.name };
  }
}

// ---------------------------------------------------------------------------
// Provider selection + logging wrapper
// ---------------------------------------------------------------------------

function getProvider(): EmailProvider {
  const hasGraphCreds =
    process.env.OUTLOOK_TENANT_ID &&
    process.env.OUTLOOK_CLIENT_ID &&
    process.env.OUTLOOK_CLIENT_SECRET &&
    process.env.OUTLOOK_SENDER_EMAIL;

  return hasGraphCreds ? new GraphEmailProvider() : new MockEmailProvider();
}

/**
 * Send an email through the configured provider and log the result.
 * NEVER throws — email is the formality layer, not the critical path.
 */
export async function sendEmail(email: OutgoingEmail): Promise<EmailSendResult> {
  const provider = getProvider();
  let result: EmailSendResult;

  try {
    result = await provider.send(email);
  } catch (e: any) {
    result = { status: "failed", provider: provider.name, error: String(e?.message || e) };
  }

  // Log every attempt (per recipient for audit granularity)
  for (const r of email.to) {
    await db.emailLog
      .create({
        data: {
          caseId: email.caseId || null,
          category: email.category,
          recipientEmail: r.email,
          recipientName: r.name,
          recipientRole: r.role,
          subject: email.subject,
          bodyPreview: email.bodyText.slice(0, 500),
          status: result.status,
          provider: result.provider,
          error: result.error || null,
        },
      })
      .catch((e) => console.error("EmailLog write failed:", e));
  }

  return result;
}

// ---------------------------------------------------------------------------
// Notification templates — the "formality" emails
// ---------------------------------------------------------------------------

function wrapEmailHtml(title: string, bodyHtml: string, caseId?: string): string {
  return `
  <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
    <div style="background: linear-gradient(135deg, #0f766e, #134e4a); padding: 16px 24px;">
      <h2 style="color: #ffffff; margin: 0; font-size: 18px;">${title}</h2>
      <p style="color: #99f6e4; margin: 4px 0 0; font-size: 12px;">WardFlow — Hospital Coordination System</p>
    </div>
    <div style="padding: 24px; color: #334155; font-size: 14px; line-height: 1.6;">
      ${bodyHtml}
    </div>
    <div style="background: #f8fafc; padding: 12px 24px; border-top: 1px solid #e2e8f0;">
      <p style="color: #94a3b8; font-size: 11px; margin: 0;">
        This is an automated notification from WardFlow. Reference: ${caseId || "n/a"}<br/>
        Please do not reply directly to this email — use the WardFlow app to acknowledge or update the case.
      </p>
    </div>
  </div>`;
}

export interface CaseCreatedEmailInput {
  caseId: string;
  type: string;
  title: string;
  creatorName: string;
  dueAt: Date | null;
  recipients: EmailRecipient[];
}

const ROLE_PHRASES: Record<string, string> = {
  cover: "be the covering doctor for",
  ack_required: "acknowledge receipt of",
  reviewer: "review (specialist sign-off) for",
  billing: "handle billing for",
  pharmacy: "prepare discharge medications for",
  transport: "arrange transport for",
};

/** Formal email on case creation — the mandatory formality layer. */
export async function notifyCaseCreated(input: CaseCreatedEmailInput): Promise<void> {
  if (input.recipients.length === 0) return;

  const dueStr = input.dueAt
    ? new Date(input.dueAt).toLocaleString("en-MY", { dateStyle: "medium", timeStyle: "short" })
    : "No deadline set";

  const bodyHtml = `
    <p>A new <strong>${input.type.toUpperCase()}</strong> case has been created by <strong>${input.creatorName}</strong>:</p>
    <div style="background:#f0fdfa; border-left: 4px solid #0f766e; padding: 12px 16px; margin: 12px 0; border-radius: 4px;">
      <strong>${input.title}</strong>
    </div>
    <p><strong>Deadline:</strong> ${dueStr}</p>
    <p>Your assigned role is shown below. Please open WardFlow to acknowledge or take action:
    <br/><span style="color:#94a3b8;">(Acknowledge in the app — this email is the formal record.)</span></p>
  `;

  const bodyText = `New ${input.type.toUpperCase()} case: ${input.title}\nCreated by: ${input.creatorName}\nDeadline: ${dueStr}\nOpen WardFlow to acknowledge.`;

  await sendEmail({
    to: input.recipients,
    subject: `[WardFlow][${input.type.toUpperCase()}] ${input.title}`,
    bodyHtml: wrapEmailHtml("New Case Requires Your Action", bodyHtml, input.caseId),
    bodyText,
    caseId: input.caseId,
    category: "case-created",
  });
}

export interface CaseStatusChangedEmailInput {
  caseId: string;
  type: string;
  title: string;
  fromStatus: string;
  toStatus: string;
  actorName: string;
  recipients: EmailRecipient[];
}

/** Formal email on status change (only for significant transitions). */
export async function notifyCaseStatusChanged(input: CaseStatusChangedEmailInput): Promise<void> {
  if (input.recipients.length === 0) return;

  const significant = ["action_needed", "rejected", "ready_to_discharge", "discharged", "approved", "cancelled"];
  if (!significant.includes(input.toStatus)) return; // skip noisy transitions

  const bodyHtml = `
    <p>Case status updated by <strong>${input.actorName}</strong>:</p>
    <div style="background:#f0fdfa; border-left: 4px solid #0f766e; padding: 12px 16px; margin: 12px 0; border-radius: 4px;">
      <strong>${input.title}</strong><br/>
      <span style="color:#64748b;">${input.fromStatus} → <strong>${input.toStatus}</strong></span>
    </div>
    <p>Open WardFlow for details and next actions.</p>
  `;

  const bodyText = `Case "${input.title}" status: ${input.fromStatus} → ${input.toStatus} (by ${input.actorName})`;

  await sendEmail({
    to: input.recipients,
    subject: `[WardFlow][${input.type.toUpperCase()}] Status: ${input.toStatus} — ${input.title}`,
    bodyHtml: wrapEmailHtml("Case Status Updated", bodyHtml, input.caseId),
    bodyText,
    caseId: input.caseId,
    category: "case-status",
  });
}
