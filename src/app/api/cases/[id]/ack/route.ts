import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { ackSchema } from "@/lib/validation";
import { rateLimit, clientKey, tooManyRequests } from "@/lib/rate-limit";

// POST /api/cases/[id]/ack — acknowledge my assignment on this case
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rl = rateLimit(clientKey(req, "cases:ack"), { limit: 60, windowMs: 60_000 });
  if (!rl.allowed) return tooManyRequests(rl.retryAfterSec);

  try {
    const user = await getCurrentUser();
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const parsed = ackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }
    const note = parsed.data.note || "";

    const assignment = await db.caseAssignment.findFirst({
      where: { caseId: id, userId: user.id },
    });

    if (!assignment) {
      return NextResponse.json(
        { error: "You have no assignment on this case" },
        { status: 403 }
      );
    }

    if (assignment.ackAt) {
      return NextResponse.json(
        { error: "Already acknowledged", assignment },
        { status: 409 }
      );
    }

    const now = new Date();
    const updated = await db.caseAssignment.update({
      where: { id: assignment.id },
      data: { ackAt: now, ackById: user.id, ackNote: note },
    });

    // Log event
    await db.caseEvent.create({
      data: {
        caseId: id,
        eventType: "ack",
        actorId: user.id,
        payload: JSON.stringify({ role: assignment.role, note }),
      },
    });

    // Mark related notifications as acked
    await db.notification.updateMany({
      where: { caseId: id, recipientId: user.id, status: "pending" },
      data: { status: "acked", ackAt: now, ackById: user.id },
    });

    return NextResponse.json({ assignment: updated });
  } catch (error) {
    console.error("Ack error:", error);
    return NextResponse.json(
      { error: "Failed to acknowledge", details: String(error) },
      { status: 500 }
    );
  }
}
