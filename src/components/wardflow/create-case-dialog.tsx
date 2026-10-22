"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { CASE_STATUSES, STATUS_LABELS, type CaseType, type Priority } from "@/lib/constants";
import { Loader2 } from "lucide-react";

interface User {
  id: string;
  name: string;
  role: string;
  department: string | null;
  avatarColor: string;
}

interface Ward {
  id: string;
  name: string;
  code: string;
}

interface CreateCaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  moduleType: CaseType;
  onCreated: () => void;
}

const ROLE_OPTIONS_BY_MODULE: Record<CaseType, { value: string; label: string }[]> = {
  leave: [
    { value: "cover", label: "Covering Doctor" },
    { value: "ack_required", label: "Acknowledge (e.g., ward sister)" },
    { value: "reviewer", label: "Reviewer (e.g., specialist)" },
  ],
  gl: [
    { value: "reviewer", label: "Reviewer (Specialist sign-off)" },
    { value: "billing", label: "Billing team" },
  ],
  discharge: [
    { value: "pharmacy", label: "Pharmacy" },
    { value: "billing", label: "Billing" },
    { value: "transport", label: "Transport" },
    { value: "ack_required", label: "Ward sister (acknowledge)" },
  ],
};

const FIELD_LABELS: Record<string, string> = {
  leaveType: "Leave type",
  startDate: "Start date",
  endDate: "End date",
  reason: "Reason",
  affectedPatients: "Affected patients",
  notes: "Notes",
  insurer: "Insurer",
  panel: "Panel",
  procedure: "Procedure",
  indication: "Indication",
  estimatedCost: "Estimated cost",
  diagnosis: "Diagnosis",
  dischargeDate: "Discharge date",
  dischargeTo: "Discharge to",
  medications: "Medications",
  blocker: "Blocker",
};

export function CreateCaseDialog({
  open,
  onOpenChange,
  moduleType,
  onCreated,
}: CreateCaseDialogProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [title, setTitle] = useState("");
  const [patientMrn, setPatientMrn] = useState("");
  const [patientName, setPatientName] = useState("");
  const [wardId, setWardId] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [dueAt, setDueAt] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [assignments, setAssignments] = useState<{ userId: string; role: string }[]>([]);

  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      fetch("/api/users").then((r) => r.json()).then((d) => setUsers(d.users || []));
      fetch("/api/wards").then((r) => r.json()).then((d) => setWards(d.wards || []));
    }
  }, [open]);

  // Reset form when module changes
  useEffect(() => {
    setTitle("");
    setPatientMrn("");
    setPatientName("");
    setWardId("");
    setPriority("normal");
    setDueAt("");
    setFields({});
    setAssignments([]);
  }, [moduleType, open]);

  const fieldDefs = getFieldsForModule(moduleType);

  const handleSubmit = async () => {
    if (!title.trim()) {
      toast({ title: "Title is required", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, any> = { ...fields };
      const body: any = {
        type: moduleType,
        title: title.trim(),
        priority,
        wardId: wardId || null,
        payload,
        assignments: assignments.filter((a) => a.userId && a.role),
        dueAt: dueAt ? new Date(dueAt).toISOString() : null,
      };
      if (patientMrn) body.patientMrn = patientMrn;
      if (patientName) body.patientName = patientName;

      const res = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create case");
      }

      toast({ title: "Case created", description: "Notifications sent to assigned team members." });
      onCreated();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Failed to create", description: e.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const addAssignment = () => {
    setAssignments([...assignments, { userId: "", role: ROLE_OPTIONS_BY_MODULE[moduleType][0].value }]);
  };

  const updateAssignment = (idx: number, key: "userId" | "role", value: string) => {
    const next = [...assignments];
    next[idx] = { ...next[idx], [key]: value };
    setAssignments(next);
  };

  const removeAssignment = (idx: number) => {
    setAssignments(assignments.filter((_, i) => i !== idx));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>
            New {moduleType === "leave" ? "Leave Request" : moduleType === "gl" ? "Guarantee Letter Case" : "Discharge Case"}
          </DialogTitle>
          <DialogDescription>
            Fill in the details. Notifications will be sent to assigned team members.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Title */}
          <div className="space-y-1.5">
            <Label htmlFor="title">Title <span className="text-rose-500">*</span></Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                moduleType === "leave"
                  ? "Annual leave — Dr. [name] ([N] days)"
                  : moduleType === "gl"
                  ? "GL — [Procedure] (MRN-XXXX)"
                  : "Discharge — [Patient name] ([diagnosis short])"
              }
            />
          </div>

          {/* Patient info — only for GL and discharge */}
          {moduleType !== "leave" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="mrn">Patient MRN</Label>
                <Input
                  id="mrn"
                  value={patientMrn}
                  onChange={(e) => setPatientMrn(e.target.value)}
                  placeholder="MRN-2024-XXXXX"
                  className="font-mono text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pname">Patient name</Label>
                <Input
                  id="pname"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="As per chart"
                />
              </div>
            </div>
          )}

          {/* Ward + priority + due */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ward">Ward</Label>
              <Select value={wardId} onValueChange={setWardId}>
                <SelectTrigger id="ward">
                  <SelectValue placeholder="Select ward" />
                </SelectTrigger>
                <SelectContent>
                  {wards.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.code} — {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prio">Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
                <SelectTrigger id="prio">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="due">Due date</Label>
              <Input
                id="due"
                type="datetime-local"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
              />
            </div>
          </div>

          {/* Type-specific fields */}
          <div className="space-y-3 border-t pt-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {moduleType === "leave" ? "Leave details" : moduleType === "gl" ? "GL details" : "Discharge details"}
            </h4>
            {fieldDefs.map((f) => (
              <div key={f.key} className="space-y-1.5">
                <Label htmlFor={f.key}>{FIELD_LABELS[f.key] || f.key}</Label>
                {f.type === "textarea" ? (
                  <Textarea
                    id={f.key}
                    value={fields[f.key] || ""}
                    onChange={(e) => setFields({ ...fields, [f.key]: e.target.value })}
                    placeholder={f.placeholder}
                    rows={2}
                    className="resize-none"
                  />
                ) : (
                  <Input
                    id={f.key}
                    type={f.type || "text"}
                    value={fields[f.key] || ""}
                    onChange={(e) => setFields({ ...fields, [f.key]: e.target.value })}
                    placeholder={f.placeholder}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Assignments */}
          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Assign team members
              </h4>
              <Button type="button" variant="ghost" size="sm" onClick={addAssignment}>
                + Add
              </Button>
            </div>
            {assignments.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No additional assignments. You will be the owner by default.
              </p>
            ) : (
              <div className="space-y-2">
                {assignments.map((a, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
                    <Select value={a.userId} onValueChange={(v) => updateAssignment(idx, "userId", v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select person" />
                      </SelectTrigger>
                      <SelectContent>
                        {users.map((u) => (
                          <SelectItem key={u.id} value={u.id}>
                            {u.name} ({u.role})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={a.role} onValueChange={(v) => updateAssignment(idx, "role", v)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLE_OPTIONS_BY_MODULE[moduleType].map((r) => (
                          <SelectItem key={r.value} value={r.value}>
                            {r.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeAssignment(idx)}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
            Create case
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function getFieldsForModule(moduleType: CaseType) {
  if (moduleType === "leave") {
    return [
      { key: "leaveType", placeholder: "Annual Leave / Cuti Gantian / Emergency Leave / Medical Leave", type: "text" },
      { key: "startDate", type: "date" },
      { key: "endDate", type: "date" },
      { key: "reason", placeholder: "Brief reason (optional)", type: "text" },
      { key: "affectedPatients", placeholder: "Number of patients affected", type: "number" },
      { key: "notes", placeholder: "Handover notes / coverage instructions", type: "textarea" },
    ];
  }
  if (moduleType === "gl") {
    return [
      { key: "insurer", placeholder: "AIA / Great Eastern / Prudential / etc.", type: "text" },
      { key: "panel", placeholder: "Corporate / Individual / Civil service", type: "text" },
      { key: "procedure", placeholder: "Procedure / investigation requested", type: "text" },
      { key: "indication", placeholder: "Clinical indication", type: "textarea" },
      { key: "estimatedCost", placeholder: "RM XXX", type: "text" },
      { key: "insurerRef", placeholder: "Insurer GL reference (if known)", type: "text" },
    ];
  }
  // discharge
  return [
    { key: "diagnosis", placeholder: "Working / discharge diagnosis", type: "text" },
    { key: "dischargeDate", type: "date" },
    { key: "dischargeTo", placeholder: "Home / Nursing home / Transfer to another facility", type: "text" },
    { key: "medications", placeholder: "Discharge medications", type: "textarea" },
    { key: "blocker", placeholder: "Current blocker (if any)", type: "text" },
  ];
}
