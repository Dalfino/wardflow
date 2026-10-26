import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { z } from "zod";
import { sanitizeText } from "@/lib/validation";
import { rateLimit, clientKey, tooManyRequests } from "@/lib/rate-limit";
import ZAI from "z-ai-web-dev-sdk";

/**
 * POST /api/ai/handover
 * Body: { caseId: string, extraContext?: string }
 *
 * Generates an SBAR handover summary (Situation, Background, Assessment,
 * Recommendation) for a covering doctor taking over a case. Pulls the case's
 * event history + payload, sends to the LLM, returns structured handover text.
 *
 * This is the covering-doctor briefing feature: "what's the story on this
 * patient, why are they here, what's the active issue, what's the plan?"
 */

const handoverSchema = z.object({
  caseId: z.string().min(1).max(64),
  extraContext: z.string().trim().max(3000).optional(),
});

export async function POST(req: NextRequest) {
  const rl = rateLimit(clientKey(req, "ai:handover"), { limit: 10, windowMs: 60_000 });
  if (!rl.allowed) return tooManyRequests(rl.retryAfterSec);

  const t0 = Date.now();
  try {
    const user = await getCurrentUser();
    const raw = await req.json();

    const parsed = handoverSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
        { status: 400 }
      );
    }
    const { caseId, extraContext } = parsed.data;

    const c = await db.case.findUnique({
      where: { id: caseId },
      include: {
        ward: true,
        createdBy: { select: { id: true, name: true, role: true } },
        events: {
          include: { actor: { select: { name: true } } },
          orderBy: { createdAt: "asc" },
        },
        assignments: {
          include: { user: { select: { name: true, role: true } } },
        },
      },
    });

    if (!c) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    let payload: any = {};
    try { payload = JSON.parse(c.payload); } catch {}

    // Build a compact timeline from the event log
    const timeline = c.events.map((e) => {
      const p = (() => { try { return JSON.parse(e.payload); } catch { return {}; } })();
      const bits = [e.eventType];
      if (p.from && p.to) bits.push(`${p.from} -> ${p.to}`);
      if (p.note) bits.push(p.note);
      return `${e.createdAt.toISOString().slice(0, 16)} [${e.actor?.name || "system"}]: ${bits.join(" | ")}`;
    }).join("\n");

    // Minimise PHI: MRN only, no patient name in LLM context
    const context = {
      caseType: c.type,
      title: c.title,
      status: c.status,
      priority: c.priority,
      patientMrn: c.patientMrn || null,
      ward: c.ward?.name || null,
      owner: c.createdBy.name,
      clinicalDetails: payload, // diagnosis, meds, indication etc.
      eventTimeline: timeline,
      team: c.assignments.map((a) => `${a.user.name} (${a.role})`),
      extraContext: extraContext ? sanitizeText(extraContext) : undefined,
    };

    const systemPrompt = `You are a clinical handover assistant for a Malaysian hospital. You write SBAR handover summaries for covering doctors who are taking over a patient's coordination case and were NOT involved in it before.

SBAR format — use exactly these four section headers:
S — Situation: one or two sentences. Who the patient is (MRN only), where they are, and the single most active issue right now.
B — Background: why the patient is under our care, relevant diagnoses, what has happened so far (from the timeline).
A — Assessment: current status of the coordination case — what's done, what's pending, what's blocked and why.
R — Recommendation: concrete next actions for the covering doctor, in priority order, with owners where known.

Rules:
- Be concise. The covering doctor reads this in under 60 seconds.
- Use only facts present in the provided context. If something is unknown, write "Unknown — check chart" rather than inventing.
- Do NOT include the patient's name. MRN only.
- Plain medical English suitable for a doctor covering the ward.
- Output ONLY the SBAR text with the four section headers.`;

    const userPrompt = `Case context:\n${JSON.stringify(context, null, 2)}\n\n${extraContext ? `Covering doctor's specific question:\n${extraContext}\n` : ""}Write the SBAR handover summary now.`;

    const zai = await ZAI.create();
    const completion = await zai.chat.completions.create({
      messages: [
        { role: "assistant", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      thinking: { type: "disabled" },
    });

    const summary = completion.choices[0]?.message?.content?.trim() || "";

    if (!summary) {
      return NextResponse.json(
        { error: "AI returned empty summary. Please try again." },
        { status: 502 }
      );
    }

    const durationMs = Date.now() - t0;

    await db.caseEvent.create({
      data: {
        caseId,
        eventType: "note",
        actorId: user.id,
        payload: JSON.stringify({
          note: "[AI] SBAR handover summary generated",
          durationMs,
        }),
      },
    });

    return NextResponse.json({ summary, model: "z-ai-web-dev-sdk", durationMs });
  } catch (error) {
    console.error("Handover error:", error);
    return NextResponse.json(
      { error: "Failed to generate handover. Try again.", details: String(error) },
      { status: 500 }
    );
  }
}
