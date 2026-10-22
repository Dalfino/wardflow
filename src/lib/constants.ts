// Domain constants for WardFlow coordination app

export type CaseType = "leave" | "gl" | "discharge";
export type Priority = "low" | "normal" | "high" | "urgent";

// Status definitions per case type — used for kanban columns
export const CASE_STATUSES: Record<CaseType, string[]> = {
  leave: ["draft", "submitted", "acknowledged", "active", "completed", "cancelled"],
  gl: ["draft", "submitted", "insurer_review", "approved", "rejected", "action_needed"],
  discharge: ["clinically_ready", "pharmacy_pending", "transport_pending", "billing_pending", "ready_to_discharge", "discharged"],
};

// Human-readable labels per status
export const STATUS_LABELS: Record<string, string> = {
  // leave
  draft: "Draft",
  submitted: "Submitted",
  acknowledged: "Acknowledged",
  active: "On Leave",
  completed: "Completed",
  cancelled: "Cancelled",
  // gl
  insurer_review: "Insurer Review",
  approved: "Approved",
  rejected: "Rejected",
  action_needed: "Action Needed",
  // discharge
  clinically_ready: "Clinically Ready",
  pharmacy_pending: "Pharmacy Pending",
  transport_pending: "Transport Pending",
  billing_pending: "Billing Pending",
  ready_to_discharge: "Ready to Discharge",
  discharged: "Discharged",
};

// Tailwind color tokens per status — used for badges
export const STATUS_COLORS: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  submitted: "bg-amber-100 text-amber-800 border-amber-200",
  acknowledged: "bg-teal-100 text-teal-800 border-teal-200",
  active: "bg-emerald-100 text-emerald-800 border-emerald-200",
  completed: "bg-slate-100 text-slate-600 border-slate-200",
  cancelled: "bg-rose-100 text-rose-700 border-rose-200",
  insurer_review: "bg-amber-100 text-amber-800 border-amber-200",
  approved: "bg-emerald-100 text-emerald-800 border-emerald-200",
  rejected: "bg-rose-100 text-rose-700 border-rose-200",
  action_needed: "bg-orange-100 text-orange-800 border-orange-200",
  clinically_ready: "bg-amber-100 text-amber-800 border-amber-200",
  pharmacy_pending: "bg-amber-100 text-amber-800 border-amber-200",
  transport_pending: "bg-amber-100 text-amber-800 border-amber-200",
  billing_pending: "bg-amber-100 text-amber-800 border-amber-200",
  ready_to_discharge: "bg-teal-100 text-teal-800 border-teal-200",
  discharged: "bg-slate-100 text-slate-600 border-slate-200",
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

export const PRIORITY_COLORS: Record<Priority, string> = {
  low: "bg-slate-50 text-slate-600",
  normal: "bg-slate-100 text-slate-700",
  high: "bg-orange-100 text-orange-800",
  urgent: "bg-rose-100 text-rose-700",
};

export const PRIORITY_DOT: Record<Priority, string> = {
  low: "bg-slate-400",
  normal: "bg-teal-500",
  high: "bg-orange-500",
  urgent: "bg-rose-500",
};

export const MODULE_LABELS: Record<CaseType, { label: string; short: string; icon: string }> = {
  leave: { label: "Leave & Coverage", short: "Leave", icon: "calendar" },
  gl: { label: "Guarantee Letters", short: "GL", icon: "shield" },
  discharge: { label: "Discharge Coordination", short: "Discharge", icon: "log-out" },
};

// Roles for assignments
export const ASSIGNMENT_ROLES = [
  "owner",        // The doctor who owns the case
  "cover",        // Doctor covering during leave
  "reviewer",     // Senior reviewing (e.g., specialist for GL)
  "ack_required", // Must acknowledge receipt
  "billing",      // Billing team (GL/discharge)
  "pharmacy",     // Pharmacy (discharge)
  "transport",    // Transport (discharge)
  "family",       // Family contact (discharge)
] as const;

export const ROLE_LABELS: Record<string, string> = {
  owner: "Owner",
  cover: "Covering Doctor",
  reviewer: "Reviewer",
  ack_required: "Acknowledge",
  billing: "Billing",
  pharmacy: "Pharmacy",
  transport: "Transport",
  family: "Family",
};
