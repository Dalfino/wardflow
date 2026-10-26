import { z } from "zod";

/**
 * Shared zod validators for API input. Every mutating route validates through
 * these — no raw `req.json()` trusted anywhere.
 */

export const caseTypeEnum = z.enum(["leave", "gl", "discharge"]);
export const priorityEnum = z.enum(["low", "normal", "high", "urgent"]);

const dateString = z
  .string()
  .refine((s) => !Number.isNaN(Date.parse(s)), "Invalid date")
  .optional()
  .nullable();

export const createCaseSchema = z.object({
  type: caseTypeEnum,
  title: z.string().trim().min(3).max(200),
  status: z.string().trim().max(50).optional(),
  priority: priorityEnum.optional(),
  patientMrn: z
    .string()
    .trim()
    .max(40)
    .regex(/^[A-Za-z0-9\-]*$/, "MRN must be alphanumeric/dash")
    .optional()
    .or(z.literal("")),
  patientName: z.string().trim().max(120).optional().or(z.literal("")),
  wardId: z.string().trim().max(64).optional().or(z.literal("")),
  payload: z.record(z.string(), z.unknown()).optional(),
  dueAt: dateString,
  assignments: z
    .array(
      z.object({
        userId: z.string().min(1).max(64),
        role: z.string().min(1).max(30),
      })
    )
    .max(10)
    .optional(),
});

export const updateCaseSchema = z.object({
  status: z.string().trim().min(1).max(50).optional(),
  priority: priorityEnum.optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
  dueAt: dateString,
  note: z.string().trim().max(500).optional(),
});

export const addEventSchema = z.object({
  note: z.string().trim().min(1).max(2000),
  eventType: z.enum(["note", "status_changed", "ack", "escalated"]).optional(),
});

export const ackSchema = z.object({
  note: z.string().trim().max(500).optional(),
});

export const glDraftSchema = z.object({
  caseId: z.string().min(1).max(64),
  doctorNote: z.string().trim().max(3000).optional(),
});

/** Strip control chars / normalize whitespace from free text before storage. */
export function sanitizeText(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n/g, "\n")
    .trim();
}
