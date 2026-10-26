import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { updateCaseSchema } from "@/lib/validation";
import { rateLimit, clientKey, tooManyRequests } from "@/lib/rate-limit";

// PATCH /api/cases/[id] — update status, priority, payload
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Rate limit: 60 updates per minute per IP
  const rl = rateLimit(clientKey(req, "cases:patch"), { limit: 60, windowMs: 60_000 });
  if (!rl.allowed) return tooManyRequests(rl.retryAfterSec);

  try {
    const user = await getCurrentUser();
    const { id } = await params;
    const raw = await req.json();

    const parsed = updateCaseSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
        { status: 400 }
      );
    }
    const { status, priority, payload, dueAt, note } = parsed.data;

    const existing = await db.case.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    const data: any = {};
    if (status && status !== existing.status) data.status = status;
    if (priority) data.priority = priority;
    if (payload) data.payload = JSON.stringify(payload);
    if (dueAt !== undefined) data.dueAt = dueAt ? new Date(dueAt) : null;

    const updated = await db.case.update({ where: { id }, data });

    // Log status change event
    if (status && status !== existing.status) {
      await db.caseEvent.create({
        data: {
          caseId: id,
          eventType: "status_changed",
          actorId: user.id,
          payload: JSON.stringify({
            from: existing.status,
            to: status,
            note: note || "",
          }),
        },
      });

      // Fire formal status-change emails (non-blocking)
      try {
        const assignments = await db.caseAssignment.findMany({
          where: { caseId: id },
          include: { user: { select: { email: true, name: true } } },
        });
        const { notifyCaseStatusChanged } = await import("@/lib/email");
        await notifyCaseStatusChanged({
          caseId: id,
          type: existing.type,
          title: existing.title,
          fromStatus: existing.status,
          toStatus: status,
          actorName: user.name,
          recipients: assignments.map((a) => ({
            email: a.user.email,
            name: a.user.name,
            role: a.role,
          })),
        });
      } catch (emailErr) {
        console.error("Status email failed (non-blocking):", emailErr);
      }

      // If status moved to "active" (leave) or "ready_to_discharge" / "discharged", update assignments
      if (status === "discharged") {
        await db.caseAssignment.updateMany({
          where: { caseId: id, ackAt: null },
          data: { ackAt: new Date(), ackById: user.id },
        });
      }
    }

    return NextResponse.json({ case: updated });
  } catch (error) {
    console.error("Case PATCH error:", error);
    return NextResponse.json(
      { error: "Failed to update case", details: String(error) },
      { status: 500 }
    );
  }
}

// GET /api/cases/[id] — single case detail
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    const { id } = await params;

    const c = await db.case.findUnique({
      where: { id },
      include: {
        ward: true,
        createdBy: { select: { id: true, name: true, role: true, avatarColor: true, department: true } },
        assignments: {
          include: {
            user: { select: { id: true, name: true, role: true, avatarColor: true, department: true } },
          },
        },
        events: {
          include: {
            actor: { select: { id: true, name: true, avatarColor: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        notifications: {
          where: { recipientId: user.id },
        },
      },
    });

    if (!c) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    let payload: any = {};
    try { payload = JSON.parse(c.payload); } catch {}

    const myAssignment = c.assignments.find((a) => a.userId === user.id);

    return NextResponse.json({
      case: {
        ...c,
        payload,
        myAssignment,
        isOwner: c.createdById === user.id,
      },
    });
  } catch (error) {
    console.error("Case GET error:", error);
    return NextResponse.json(
      { error: "Failed to load case", details: String(error) },
      { status: 500 }
    );
  }
}
