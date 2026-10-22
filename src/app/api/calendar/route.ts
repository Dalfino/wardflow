import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// GET /api/calendar?month=YYYY-MM
// Returns all active/acknowledged leave cases overlapping the given month,
// plus a "today" snapshot for the today-summary card.
export async function GET(req: NextRequest) {
  try {
    await getCurrentUser(); // ensure user exists

    const { searchParams } = new URL(req.url);
    const monthParam = searchParams.get("month"); // YYYY-MM

    // Determine month window
    let year: number, month: number; // month is 0-indexed
    if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
      const [y, m] = monthParam.split("-").map(Number);
      year = y;
      month = m - 1;
    } else {
      const now = new Date();
      year = now.getFullYear();
      month = now.getMonth();
    }

    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0, 23, 59, 59);

    // Pull all leave cases (we'll filter by date range in JS — SQLite JSON
    // queries are limited; this is fine for the prototype's scale).
    const leaveCases = await db.case.findMany({
      where: {
        type: "leave",
        status: { in: ["submitted", "acknowledged", "active", "completed"] },
      },
      include: {
        ward: true,
        createdBy: {
          select: { id: true, name: true, role: true, avatarColor: true, department: true },
        },
        assignments: {
          where: { role: "cover" },
          include: {
            user: { select: { id: true, name: true, role: true, avatarColor: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Filter to cases overlapping this month
    const overlapping = leaveCases.filter((c) => {
      let payload: any = {};
      try { payload = JSON.parse(c.payload); } catch {}
      if (!payload.startDate || !payload.endDate) return false;
      const start = new Date(payload.startDate);
      const end = new Date(payload.endDate);
      end.setHours(23, 59, 59);
      return start <= monthEnd && end >= monthStart;
    });

    // Build day-indexed map: { 'YYYY-MM-DD': [{ caseId, doctor, cover, status }] }
    const byDay: Record<string, any[]> = {};
    for (const c of overlapping) {
      let payload: any = {};
      try { payload = JSON.parse(c.payload); } catch {}
      if (!payload.startDate || !payload.endDate) continue;
      const start = new Date(payload.startDate);
      const end = new Date(payload.endDate);
      end.setHours(23, 59, 59);

      const cursor = new Date(start);
      cursor.setHours(0, 0, 0, 0);
      while (cursor <= end) {
        // Only include days within the visible month
        if (cursor >= monthStart && cursor <= monthEnd) {
          const key = cursor.toISOString().slice(0, 10);
          if (!byDay[key]) byDay[key] = [];
          byDay[key].push({
            id: c.id,
            status: c.status,
            title: c.title,
            doctor: c.createdBy,
            leaveType: payload.leaveType || "Leave",
            startDate: payload.startDate,
            endDate: payload.endDate,
            reason: payload.reason || "",
            ward: c.ward,
            cover: c.assignments[0]?.user || null,
            coverAcked: !!c.assignments[0]?.ackAt,
          });
        }
        cursor.setDate(cursor.getDate() + 1);
      }
    }

    // Today snapshot
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = today.toISOString().slice(0, 10);
    const todayAbsentees = (byDay[todayKey] || []).map((entry) => {
      // Compute if leave is currently active vs upcoming
      const start = new Date(entry.startDate);
      const end = new Date(entry.endDate);
      end.setHours(23, 59, 59);
      const isTodayActive = today >= start && today <= end;
      return { ...entry, isTodayActive };
    });

    // Upcoming leaves (next 7 days) for early-warning
    const weekAhead = new Date(today);
    weekAhead.setDate(weekAhead.getDate() + 7);
    const upcoming = leaveCases.filter((c) => {
      let payload: any = {};
      try { payload = JSON.parse(c.payload); } catch {}
      if (!payload.startDate) return false;
      const start = new Date(payload.startDate);
      return start > today && start <= weekAhead;
    }).map((c) => {
      let payload: any = {};
      try { payload = JSON.parse(c.payload); } catch {}
      return {
        id: c.id,
        status: c.status,
        title: c.title,
        doctor: c.createdBy,
        leaveType: payload.leaveType,
        startDate: payload.startDate,
        endDate: payload.endDate,
        ward: c.ward,
        cover: c.assignments[0]?.user || null,
        coverAcked: !!c.assignments[0]?.ackAt,
      };
    });

    return NextResponse.json({
      month: { year, month: month + 1, label: new Date(year, month, 1).toLocaleString("en-US", { month: "long", year: "numeric" }) },
      byDay,
      today: {
        date: todayKey,
        absentees: todayAbsentees,
      },
      upcoming,
    });
  } catch (error) {
    console.error("Calendar API error:", error);
    return NextResponse.json(
      { error: "Failed to load calendar", details: String(error) },
      { status: 500 }
    );
  }
}
