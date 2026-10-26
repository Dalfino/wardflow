import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { glDraftSchema } from "@/lib/validation";
import { rateLimit, clientKey, tooManyRequests } from "@/lib/rate-limit";
import ZAI from "z-ai-web-dev-sdk";

// POST /api/ai/gl-draft
// Body: { caseId: string, doctorNote?: string }
// Returns: { draft: string, model: string, durationMs: number }
//
// This is the ONE AI feature in MVP — drafts a clinical justification for a GL case
// using the case's existing context (insurer, procedure, indication) + doctor's free-text note.
// Async-first: the UI calls this from a background job, not in the critical path.
export async function POST(req: NextRequest) {
  // Strict rate limit — AI calls are expensive: 10/min per IP
  const rl = rateLimit(clientKey(req, "ai:gl-draft"), { limit: 10, windowMs: 60_000 });
  if (!rl.allowed) return tooManyRequests(rl.retryAfterSec);

  const t0 = Date.now();
  try {
    const user = await getCurrentUser();
    const raw = await req.json();

    const parsed = glDraftSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
        { status: 400 }
      );
    }
    const { caseId, doctorNote } = parsed.data;

    const c = await db.case.findUnique({
      where: { id: caseId },
      include: {
        ward: true,
        createdBy: { select: { id: true, name: true, role: true } },
      },
    });

    if (!c) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    if (c.type !== "gl") {
      return NextResponse.json({ error: "Drafting is only available for GL cases" }, { status: 400 });
    }

    let payload: any = {};
    try { payload = JSON.parse(c.payload); } catch {}

    // Build context for the LLM. Keep it tight — no PHI beyond what's already in the case.
    const context = {
      insurer: payload.insurer || "Not specified",
      panel: payload.panel || "Not specified",
      procedure: payload.procedure || "Not specified",
      indication: payload.indication || "Not specified",
      estimatedCost: payload.estimatedCost || "Not specified",
      patientMrn: c.patientMrn || "Not specified",
      // IMPORTANT: do not include patient name in LLM context — minimise PHI
      ward: c.ward?.name || "Not specified",
      requestingDoctor: c.createdBy.name,
      doctorRole: c.createdBy.role,
      doctorNote: doctorNote || "",
    };

    const systemPrompt = `You are a clinical documentation assistant helping a doctor draft a Guarantee Letter (GL) clinical justification for a Malaysian private hospital.

Your job:
- Write a concise, professional clinical justification that an insurance adjuster can approve quickly.
- Use plain medical English. Avoid jargon that an insurer won't understand.
- Structure the justification as 3-4 short paragraphs:
  1. Clinical indication (why the procedure is needed)
  2. Risk if procedure is delayed or denied (clinical deterioration risk)
  3. Treatment plan summary
  4. Cost rationale if relevant
- Be specific about the clinical reasoning. Vague justifications get rejected.
- Do NOT invent clinical details. If information is missing, write "[Add: ...]" placeholder for the doctor to fill.
- Do NOT include patient name or MRN in the draft (already on the form).
- Output ONLY the justification text, no preamble, no headers like "Justification:".

You will receive case context as JSON. Use it to draft the justification.`;

    const userPrompt = `Case context:
${JSON.stringify(context, null, 2)}

${context.doctorNote ? `Doctor's additional note:\n${context.doctorNote}\n` : ""}
Draft the GL clinical justification now.`;

    const zai = await ZAI.create();
    const completion = await zai.chat.completions.create({
      messages: [
        { role: "assistant", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      thinking: { type: "disabled" },
    });

    const draft = completion.choices[0]?.message?.content?.trim() || "";

    if (!draft) {
      return NextResponse.json(
        { error: "AI returned empty draft. Please try again or write manually." },
        { status: 502 }
      );
    }

    const durationMs = Date.now() - t0;

    // Log this AI event in the case audit trail (no PHI in the event log)
    await db.caseEvent.create({
      data: {
        caseId,
        eventType: "note",
        actorId: user.id,
        payload: JSON.stringify({
          note: "[AI] Drafted GL justification via LLM",
          durationMs,
          doctorNoteProvided: !!doctorNote,
        }),
      },
    });

    return NextResponse.json({
      draft,
      model: "z-ai-web-dev-sdk",
      durationMs,
    });
  } catch (error) {
    console.error("GL draft error:", error);
    const durationMs = Date.now() - t0;
    return NextResponse.json(
      {
        error: "Failed to draft. Try again or write manually.",
        details: String(error),
        durationMs,
      },
      { status: 500 }
    );
  }
}
