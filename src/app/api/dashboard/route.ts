import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();

    const allCases = await db.case.findMany({
      select: {
        id: true,
        type: true,
        status: true,
        priority: true,
        wardId: true,
        createdById: true,
        dueAt: true,
        assignments: {
          where: { userId: user.id },
          select: { role: true, ackAt: true },
        },
      },
    });

    const needsAttention = allCases.filter((c) => {
      const myAssignments = c.assignments;
      const hasAckPending = myAssignments.some(
        (a) => a.role === "ack_required" || a.role === "cover" || a.role === "reviewer" || a.role === "pharmacy" || a.role === "billing"
      ) && myAssignments.some((a) => !a.ackAt);
      // Owner has acked but case still needs action — should still flag as attention.
      const isOwnerActionNeeded = c.createdById === user.id
        && ["action_needed", "submitted", "rejected"].includes(c.status);
      return hasAckPending || isOwnerActionNeeded;
    });

    const myOwned = allCases.filter((c) => c.createdById === user.id);
    const myAssignments = allCases.filter((c) =>
      c.assignments.length > 0 && c.createdById !== user.id
    );

    const modules = (["leave", "gl", "discharge"] as const).map((type) => {
      const moduleCases = allCases.filter((c) => c.type === type);
      const moduleNeedsAttention = needsAttention.filter((c) => c.type === type).length;
      const moduleMyOwned = myOwned.filter((c) => c.type === type).length;
      return {
        type,
        total: moduleCases.length,
        needsAttention: moduleNeedsAttention,
        myOwned: moduleMyOwned,
      };
    });

    const pendingNotifications = await db.notification.count({
      where: {
        recipientId: user.id,
        status: "pending",
      },
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
        department: user.department,
        avatarColor: user.avatarColor,
        email: user.email,
      },
      modules,
      totals: {
        needsAttention: needsAttention.length,
        myOwned: myOwned.length,
        myAssignments: myAssignments.length,
        pendingNotifications,
      },
    });
  } catch (error) {
    console.error("Dashboard API error:", error);
    return NextResponse.json(
      { error: "Failed to load dashboard", details: String(error) },
      { status: 500 }
    );
  }
}
