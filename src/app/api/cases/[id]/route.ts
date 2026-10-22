import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// PATCH /api/cases/[id] — update status, priority, payload
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    const { id } = await params;
    const body = await req.json();
    const { status, priority, payload, dueAt } = body;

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
            note: body.note || "",
          }),
        },
      });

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
