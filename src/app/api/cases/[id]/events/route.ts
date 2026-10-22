import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// POST /api/cases/[id]/events — add a note or arbitrary event
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    const { id } = await params;
    const body = await req.json();
    const { note, eventType = "note" } = body;

    if (!note || typeof note !== "string") {
      return NextResponse.json({ error: "Note is required" }, { status: 400 });
    }

    const event = await db.caseEvent.create({
      data: {
        caseId: id,
        eventType,
        actorId: user.id,
        payload: JSON.stringify({ note }),
      },
      include: {
        actor: { select: { id: true, name: true, avatarColor: true } },
      },
    });

    return NextResponse.json({ event });
  } catch (error) {
    console.error("Event POST error:", error);
    return NextResponse.json(
      { error: "Failed to add event", details: String(error) },
      { status: 500 }
    );
  }
}
