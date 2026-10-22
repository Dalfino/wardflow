import { db } from "@/lib/db";

// Shared auth helper — replace with NextAuth session in phase 2.
const CURRENT_USER_EMAIL = "sarah.chen@hospital.my";

export async function getCurrentUser() {
  // Use upsert to avoid race conditions on parallel requests.
  return db.user.upsert({
    where: { email: CURRENT_USER_EMAIL },
    update: {},
    create: {
      email: CURRENT_USER_EMAIL,
      name: "Dr. Sarah Chen",
      role: "MO",
      department: "Internal Medicine",
      avatarColor: "#0F766E",
    },
  });
}
