import { db } from "@/lib/db";

// Seed demo data for WardFlow coordination app
// Run via POST /api/seed (idempotent — clears and reseeds)

const AVATAR_COLORS = [
  "#0F766E", // teal-700
  "#B45309", // amber-700
  "#9F1239", // rose-800
  "#1E40AF", // blue-800 (only used sparingly)
  "#166534", // green-800
  "#86198F", // fuchsia-800
];

export async function seedDatabase() {
  // Clear all tables (order matters for FK constraints)
  await db.notification.deleteMany();
  await db.caseEvent.deleteMany();
  await db.caseAssignment.deleteMany();
  await db.case.deleteMany();
  await db.ward.deleteMany();
  await db.user.deleteMany();
  await db.template.deleteMany();

  // ---- Users ----
  const users = await Promise.all([
    db.user.create({
      data: {
        email: "sarah.chen@hospital.my",
        name: "Dr. Sarah Chen",
        role: "MO",
        department: "Internal Medicine",
        avatarColor: AVATAR_COLORS[0],
      },
    }),
    db.user.create({
      data: {
        email: "arif.rahman@hospital.my",
        name: "Dr. Arif Rahman",
        role: "Specialist",
        department: "Internal Medicine",
        avatarColor: AVATAR_COLORS[1],
      },
    }),
    db.user.create({
      data: {
        email: "mei.ling@hospital.my",
        name: "Dr. Mei Ling Tan",
        role: "MO",
        department: "Internal Medicine",
        avatarColor: AVATAR_COLORS[2],
      },
    }),
    db.user.create({
      data: {
        email: "raj.kumar@hospital.my",
        name: "Dr. Raj Kumar",
        role: "Specialist",
        department: "Internal Medicine",
        avatarColor: AVATAR_COLORS[3],
      },
    }),
    db.user.create({
      data: {
        email: "ward.sister@hospital.my",
        name: "Sister Aisyah",
        role: "Nurse",
        department: "Ward 5B",
        avatarColor: AVATAR_COLORS[4],
      },
    }),
    db.user.create({
      data: {
        email: "billing@hospital.my",
        name: "Encik Hafiz (Billing)",
        role: "Billing",
        department: "Finance",
        avatarColor: AVATAR_COLORS[5],
      },
    }),
    db.user.create({
      data: {
        email: "pharmacy@hospital.my",
        name: "Pharmacist Wei",
        role: "Pharmacy",
        department: "Pharmacy",
        avatarColor: AVATAR_COLORS[0],
      },
    }),
  ]);

  const [sarah, arif, meiLing, raj, sister, billing, pharmacy] = users;

  // ---- Wards ----
  const ward5B = await db.ward.create({
    data: { name: "Ward 5B — Internal Medicine", code: "5B-IM" },
  });

  // ---- Templates ----
  await db.template.createMany({
    data: [
      {
        type: "leave",
        name: "Standard Leave Notification",
        body: "Dr. {owner} will be on {leave_type} from {start} to {end}. Covering: Dr. {cover}. For urgent matters regarding patients under Dr. {owner}, please contact Dr. {cover} directly.",
        isDefault: true,
      },
      {
        type: "gl",
        name: "GL Clinical Justification — Standard",
        body: "Patient {mrn} ({patient_name}) requires {procedure} due to {indication}. Clinical rationale: {rationale}. Without this procedure, the patient is at risk of {risk}.",
        isDefault: true,
      },
      {
        type: "discharge",
        name: "Discharge Readiness Checklist",
        body: "Patient {mrn} ({patient_name}) is clinically ready for discharge on {date}. Pending items: pharmacy, transport, billing clearance, family notification.",
        isDefault: true,
      },
    ],
  });

  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const inThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const inFiveDays = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  // ---- LEAVE cases ----
  const leave1 = await db.case.create({
    data: {
      type: "leave",
      status: "submitted",
      priority: "high",
      title: "Annual leave — Dr. Sarah Chen (3 days)",
      wardId: ward5B.id,
      createdById: sarah.id,
      dueAt: tomorrow,
      payload: JSON.stringify({
        leaveType: "Annual Leave",
        startDate: inThreeDays.toISOString().slice(0, 10),
        endDate: inFiveDays.toISOString().slice(0, 10),
        reason: "Family event",
        affectedPatients: 12,
        notes: "Handover note in progress. Will finalize by Tuesday.",
      }),
    },
  });
  await db.caseAssignment.createMany({
    data: [
      { caseId: leave1.id, userId: sarah.id, role: "owner" },
      { caseId: leave1.id, userId: arif.id, role: "cover" },
      { caseId: leave1.id, userId: sister.id, role: "ack_required" },
      { caseId: leave1.id, userId: raj.id, role: "ack_required" },
    ],
  });
  await db.caseEvent.create({
    data: {
      caseId: leave1.id,
      eventType: "created",
      actorId: sarah.id,
      payload: JSON.stringify({ note: "Leave request submitted" }),
    },
  });
  await db.notification.createMany({
    data: [
      { caseId: leave1.id, recipientId: arif.id, message: "You're assigned as covering doctor for Dr. Sarah's leave (3 days). Acknowledge required.", dueAt: tomorrow, status: "pending" },
      { caseId: leave1.id, recipientId: sister.id, message: "Dr. Sarah on leave in 3 days. Acknowledge receipt for Ward 5B coverage.", dueAt: tomorrow, status: "pending" },
      { caseId: leave1.id, recipientId: raj.id, message: "Dr. Sarah on leave. Please acknowledge — your reviews may be affected.", dueAt: tomorrow, status: "pending" },
    ],
  });

  const leave2 = await db.case.create({
    data: {
      type: "leave",
      status: "active",
      priority: "normal",
      title: "Cuti Gantian — Dr. Mei Ling (today)",
      wardId: ward5B.id,
      createdById: meiLing.id,
      payload: JSON.stringify({
        leaveType: "Cuti Gantian (Replacement Leave)",
        startDate: now.toISOString().slice(0, 10),
        endDate: now.toISOString().slice(0, 10),
        reason: "On-call replacement from last weekend",
        affectedPatients: 8,
      }),
    },
  });
  await db.caseAssignment.createMany({
    data: [
      { caseId: leave2.id, userId: meiLing.id, role: "owner" },
      { caseId: leave2.id, userId: arif.id, role: "cover", ackAt: now, ackById: arif.id },
      { caseId: leave2.id, userId: sister.id, role: "ack_required", ackAt: now, ackById: sister.id },
    ],
  });
  await db.caseEvent.create({
    data: {
      caseId: leave2.id,
      eventType: "created",
      actorId: meiLing.id,
      payload: JSON.stringify({ note: "Cuti gantian submitted" }),
    },
  });
  await db.caseEvent.create({
    data: {
      caseId: leave2.id,
      eventType: "ack",
      actorId: arif.id,
      payload: JSON.stringify({ role: "cover", note: "Confirmed — covering Mei Ling's patients today." }),
    },
  });

  // ---- GL cases ----
  const gl1 = await db.case.create({
    data: {
      type: "gl",
      status: "action_needed",
      priority: "urgent",
      patientMrn: "MRN-2024-08851",
      patientName: "Mr. Tan Boon Hock",
      title: "GL — Coronary Angiogram (MRN-2024-08851)",
      wardId: ward5B.id,
      createdById: sarah.id,
      dueAt: tomorrow,
      payload: JSON.stringify({
        insurer: "AIA Malaysia",
        panel: "Corporate — Petronas",
        procedure: "Coronary Angiogram ± PCI",
        indication: "NSTEMI, troponin-positive, ongoing chest pain",
        estimatedCost: "RM 18,500",
        insurerRef: "AIA-2024-GL-99231",
        actionNeeded: "Insurer requested additional clinical justification — needs specialist sign-off",
      }),
    },
  });
  await db.caseAssignment.createMany({
    data: [
      { caseId: gl1.id, userId: sarah.id, role: "owner" },
      { caseId: gl1.id, userId: raj.id, role: "reviewer" },
      { caseId: gl1.id, userId: billing.id, role: "billing", ackAt: now, ackById: billing.id },
    ],
  });
  await db.caseEvent.create({
    data: {
      caseId: gl1.id,
      eventType: "created",
      actorId: sarah.id,
      payload: JSON.stringify({ note: "GL submitted to AIA via portal" }),
    },
  });
  await db.caseEvent.create({
    data: {
      caseId: gl1.id,
      eventType: "status_changed",
      actorId: billing.id,
      payload: JSON.stringify({ from: "submitted", to: "insurer_review", note: "Insurer acknowledged, in review" }),
    },
  });
  await db.caseEvent.create({
    data: {
      caseId: gl1.id,
      eventType: "status_changed",
      actorId: billing.id,
      payload: JSON.stringify({ from: "insurer_review", to: "action_needed", note: "Insurer needs specialist sign-off — urgent, procedure scheduled tomorrow" }),
    },
  });
  await db.notification.create({
    data: {
      caseId: gl1.id,
      recipientId: raj.id,
      message: "URGENT: AIA needs your specialist sign-off on GL for Mr. Tan Boon Hock's coronary angiogram (scheduled tomorrow).",
      dueAt: now,
      status: "pending",
    },
  });

  const gl2 = await db.case.create({
    data: {
      type: "gl",
      status: "insurer_review",
      priority: "normal",
      patientMrn: "MRN-2024-09122",
      patientName: "Madam Siti Aishah",
      title: "GL — MRI Brain (MRN-2024-09122)",
      wardId: ward5B.id,
      createdById: meiLing.id,
      payload: JSON.stringify({
        insurer: "Great Eastern",
        panel: "Individual Life",
        procedure: "MRI Brain with contrast",
        indication: "New-onset seizures, workup for space-occupying lesion",
        estimatedCost: "RM 3,200",
        insurerRef: "GE-2024-GL-44781",
      }),
    },
  });
  await db.caseAssignment.createMany({
    data: [
      { caseId: gl2.id, userId: meiLing.id, role: "owner" },
      { caseId: gl2.id, userId: billing.id, role: "billing" },
    ],
  });

  const gl3 = await db.case.create({
    data: {
      type: "gl",
      status: "approved",
      priority: "normal",
      patientMrn: "MRN-2024-08440",
      patientName: "Encik Lim Chee Meng",
      title: "GL — Upper GI Endoscopy (MRN-2024-08440)",
      wardId: ward5B.id,
      createdById: arif.id,
      createdAt: yesterday,
      payload: JSON.stringify({
        insurer: "Prudential",
        panel: "Corporate — Maybank",
        procedure: "OGD with biopsy",
        indication: "Persistent dyspepsia, weight loss",
        estimatedCost: "RM 2,800",
        insurerRef: "PRU-2024-GL-71204",
      }),
    },
  });
  await db.caseAssignment.createMany({
    data: [
      { caseId: gl3.id, userId: arif.id, role: "owner" },
      { caseId: gl3.id, userId: billing.id, role: "billing" },
    ],
  });

  // ---- Discharge cases ----
  const dc1 = await db.case.create({
    data: {
      type: "discharge",
      status: "pharmacy_pending",
      priority: "high",
      patientMrn: "MRN-2024-08812",
      patientName: "Mr. Ganesan Subramaniam",
      title: "Discharge — Mr. Ganesan (CAP, ready for home)",
      wardId: ward5B.id,
      createdById: sarah.id,
      dueAt: now,
      payload: JSON.stringify({
        diagnosis: "Community-acquired pneumonia, resolved",
        dischargeDate: now.toISOString().slice(0, 10),
        dischargeTo: "Home",
        flags: {
          clinicallyReady: true,
          pharmacyReady: false,
          transportReady: true,
          billingCleared: true,
          familyInformed: true,
        },
        medications: "Amoxicillin PO 7 days, paracetamol PRN",
      }),
    },
  });
  await db.caseAssignment.createMany({
    data: [
      { caseId: dc1.id, userId: sarah.id, role: "owner" },
      { caseId: dc1.id, userId: pharmacy.id, role: "pharmacy" },
      { caseId: dc1.id, userId: billing.id, role: "billing", ackAt: now, ackById: billing.id },
      { caseId: dc1.id, userId: sister.id, role: "ack_required" },
    ],
  });
  await db.caseEvent.create({
    data: {
      caseId: dc1.id,
      eventType: "created",
      actorId: sarah.id,
      payload: JSON.stringify({ note: "Marked clinically ready for discharge" }),
    },
  });
  await db.notification.create({
    data: {
      caseId: dc1.id,
      recipientId: pharmacy.id,
      message: "Discharge meds pending for Mr. Ganesan (CAP, home discharge today). Please prioritize.",
      dueAt: now,
      status: "pending",
    },
  });

  const dc2 = await db.case.create({
    data: {
      type: "discharge",
      status: "billing_pending",
      priority: "normal",
      patientMrn: "MRN-2024-08567",
      patientName: "Madam Lim Mei Hua",
      title: "Discharge — Madam Lim (cellulitis, GL pending)",
      wardId: ward5B.id,
      createdById: meiLing.id,
      dueAt: tomorrow,
      payload: JSON.stringify({
        diagnosis: "Lower limb cellulitis, IV antibiotics completed",
        dischargeDate: tomorrow.toISOString().slice(0, 10),
        dischargeTo: "Home",
        flags: {
          clinicallyReady: true,
          pharmacyReady: true,
          transportReady: true,
          billingCleared: false,
          familyInformed: true,
        },
        blocker: "Awaiting final GL invoice approval from AIA",
      }),
    },
  });
  await db.caseAssignment.createMany({
    data: [
      { caseId: dc2.id, userId: meiLing.id, role: "owner" },
      { caseId: dc2.id, userId: billing.id, role: "billing" },
      { caseId: dc2.id, userId: sister.id, role: "ack_required" },
    ],
  });

  const dc3 = await db.case.create({
    data: {
      type: "discharge",
      status: "ready_to_discharge",
      priority: "low",
      patientMrn: "MRN-2024-08601",
      patientName: "Mr. Wong Chi Keong",
      title: "Discharge — Mr. Wong (DKA, ready)",
      wardId: ward5B.id,
      createdById: arif.id,
      createdAt: yesterday,
      payload: JSON.stringify({
        diagnosis: "Diabetic ketoacidosis, resolved",
        dischargeDate: now.toISOString().slice(0, 10),
        dischargeTo: "Home with follow-up",
        flags: {
          clinicallyReady: true,
          pharmacyReady: true,
          transportReady: true,
          billingCleared: true,
          familyInformed: true,
        },
      }),
    },
  });
  await db.caseAssignment.createMany({
    data: [
      { caseId: dc3.id, userId: arif.id, role: "owner" },
      { caseId: dc3.id, userId: pharmacy.id, role: "pharmacy", ackAt: now, ackById: pharmacy.id },
      { caseId: dc3.id, userId: billing.id, role: "billing", ackAt: now, ackById: billing.id },
    ],
  });

  return {
    users: users.length,
    wards: 1,
    cases: 6,
    templates: 3,
  };
}
