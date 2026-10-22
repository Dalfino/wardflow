import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/users — list all users (for assignment pickers)
export async function GET() {
  const users = await db.user.findMany({
    select: {
      id: true,
      name: true,
      role: true,
      department: true,
      avatarColor: true,
      email: true,
    },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ users });
}
