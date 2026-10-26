import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { createCaseSchema, sanitizeText } from "@/lib/validation";
import { rateLimit, clientKey, tooManyRequests } from "@/lib/rate-limit";

// GET /api/cases?type=leave&filter=mine|attention|all
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") as "leave" | "gl" | "discharge" | null;
    const filter = searchParams.get("filter") || "all";

    const where: { type?: string } = {};
    if (type) where.type = type;

    const cases = await db.case.findMany({
      where,
      include: {
        ward: true,
        createdBy: { select: { id: true, name: true, role: true, avatarColor: true } },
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
          select: { id: true, status: true, message: true, dueAt: true },
        },
      },
      orderBy: [
        { priority: "desc" },
        { updatedAt: "desc" },
      ],
    });

    // Enrich with computed fields
    const enriched = cases.map((c) => {
      const myAssignment = c.assignments.find((a) => a.userId === user.id);
      const isOwner = c.createdById === user.id;
      const needsMyAck = myAssignment && !myAssignment.ackAt && ["ack_required", "cover", "reviewer", "pharmacy", "billing"].includes(myAssignment.role);
      const ownerActionNeeded = isOwner && ["action_needed", "submitted", "rejected"].includes(c.status);

      let payload: any = {};
      try { payload = JSON.parse(c.payload); } catch {}

      return {
        id: c.id,
        type: c.type,
        status: c.status,
        priority: c.priority,
        title: c.title,
        patientMrn: c.patientMrn,
        patientName: c.patientName,
        ward: c.ward,
        createdBy: c.createdBy,
        isOwner,
        myAssignment: myAssignment ? {
          role: myAssignment.role,
          ackAt: myAssignment.ackAt,
        } : null,
        needsMyAck: !!needsMyAck,
        ownerActionNeeded,
        needsAttention: !!needsMyAck || ownerActionNeeded,
        assignments: c.assignments.map((a) => ({
          id: a.id,
          role: a.role,
          user: a.user,
          ackAt: a.ackAt,
          ackById: a.ackById,
        })),
        events: c.events.map((e) => ({
          id: e.id,
          eventType: e.eventType,
          actor: e.actor,
          payload: (() => { try { return JSON.parse(e.payload); } catch { return {}; } })(),
          createdAt: e.createdAt,
        })),
        notifications: c.notifications,
        payload,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        dueAt: c.dueAt,
      };
    });

    // Apply filter
    let filtered = enriched;
    if (filter === "mine") {
      filtered = enriched.filter((c) => c.isOwner || c.myAssignment);
    } else if (filter === "attention") {
      filtered = enriched.filter((c) => c.needsAttention);
    }

    return NextResponse.json({ cases: filtered });
  } catch (error) {
    console.error("Cases GET error:", error);
    return NextResponse.json(
      { error: "Failed to load cases", details: String(error) },
      { status: 500 }
    );
  }
}

// POST /api/cases — create a new case
export async function POST(req: NextRequest) {
  // Rate limit: 20 case creations per minute per IP
  const rl = rateLimit(clientKey(req, "cases:post"), { limit: 20, windowMs: 60_000 });
  if (!rl.allowed) return tooManyRequests(rl.retryAfterSec);

  try {
    const user = await getCurrentUser();
    const raw = await req.json();

    // Validate + sanitize
    const parsed = createCaseSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
        { status: 400 }
      );
    }
    const { type, status, priority, patientMrn, patientName, wardId, title, payload, dueAt, assignments } = parsed.data;

    const cleanTitle = sanitizeText(title);
    const cleanPatientName = patientName ? sanitizeText(patientName) : null;

    const newCase = await db.case.create({
      data: {
        type,
        status: status || (type === "leave" ? "submitted" : type === "gl" ? "submitted" : "clinically_ready"),
        priority: priority || "normal",
        patientMrn: patientMrn || null,
        patientName: cleanPatientName,
        wardId: wardId || null,
        title: cleanTitle,
        payload: JSON.stringify(payload || {}),
        createdById: user.id,
        dueAt: dueAt ? new Date(dueAt) : null,
      },
    });

    // Always create owner assignment
    await db.caseAssignment.create({
      data: { caseId: newCase.id, userId: user.id, role: "owner" },
    });

    // Create additional assignments
    if (Array.isArray(assignments)) {
      for (const a of assignments) {
        if (a.userId && a.role && a.userId !== user.id) {
          await db.caseAssignment.create({
            data: { caseId: newCase.id, userId: a.userId, role: a.role },
          }).catch(() => {}); // skip duplicates
        }
      }
    }

    // Initial event
    await db.caseEvent.create({
      data: {
        caseId: newCase.id,
        eventType: "created",
        actorId: user.id,
        payload: JSON.stringify({ note: "Case created" }),
      },
    });

    // Create notifications for assignees
    const finalAssignments = await db.caseAssignment.findMany({
      where: { caseId: newCase.id, userId: { not: user.id } },
      include: { user: true },
    });
    for (const a of finalAssignments) {
      const roleLabel = a.role === "ack_required" ? "acknowledge" : a.role === "cover" ? "cover for" : a.role;
      await db.notification.create({
        data: {
          caseId: newCase.id,
          recipientId: a.userId,
          message: `New ${type.toUpperCase()} case requires your ${roleLabel}: ${cleanTitle}`,
          status: "pending",
          dueAt: dueAt ? new Date(dueAt) : null,
        },
      });
    }

    // Fire the formal notification emails (async, non-blocking for the response)
    try {
      const { notifyCaseCreated } = await import("@/lib/email");
      await notifyCaseCreated({
        caseId: newCase.id,
        type,
        title: cleanTitle,
        creatorName: user.name,
        dueAt: dueAt ? new Date(dueAt) : null,
        recipients: finalAssignments.map((a) => ({
          email: a.user.email,
          name: a.user.name,
          role: a.role,
        })),
      });
    } catch (emailErr) {
      // Email failure must NEVER block case creation
      console.error("Email dispatch failed (non-blocking):", emailErr);
    }

    return NextResponse.json({ case: newCase });
  } catch (error) {
    console.error("Cases POST error:", error);
    return NextResponse.json(
      { error: "Failed to create case", details: String(error) },
      { status: 500 }
    );
  }
}
