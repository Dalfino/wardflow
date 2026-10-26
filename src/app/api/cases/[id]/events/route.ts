import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { addEventSchema, sanitizeText } from "@/lib/validation";
import { rateLimit, clientKey, tooManyRequests } from "@/lib/rate-limit";

// POST /api/cases/[id]/events — add a note or arbitrary event
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    const { id } = await params;
    const raw = await req.json();

    const parsed = addEventSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
        { status: 400 }
      );
    }
    const { note: rawNote, eventType = "note" } = parsed.data;
    const note = sanitizeText(rawNote);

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
