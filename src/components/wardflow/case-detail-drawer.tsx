"use client";

import { useState, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  CheckCircle2,
  Clock,
  MessageSquare,
  UserCircle,
  Activity,
  AlertTriangle,
  Send,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusBadge, PriorityBadge, UserAvatar } from "./badges";
import { GlDrafter } from "./gl-drafter";
import { HandoverBrief } from "./handover-brief";
import { VoiceNote } from "./voice-note";
import {
  ROLE_LABELS,
  CASE_STATUSES,
  STATUS_LABELS,
  type CaseType,
  type Priority,
} from "@/lib/constants";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow, format } from "date-fns";

interface CaseDetailProps {
  caseId: string | null;
  open: boolean;
  onClose: () => void;
  onCaseUpdated: () => void;
}

interface CaseDetail {
  id: string;
  type: CaseType;
  status: string;
  priority: Priority;
  title: string;
  patientMrn: string | null;
  patientName: string | null;
  ward: { id: string; name: string; code: string } | null;
  createdBy: { id: string; name: string; role: string; avatarColor: string; department: string | null };
  isOwner: boolean;
  myAssignment: { id: string; role: string; ackAt: string | null; ackNote: string | null } | null;
  assignments: {
    id: string;
    role: string;
    ackAt: string | null;
    user: { id: string; name: string; role: string; avatarColor: string; department: string | null };
  }[];
  events: {
    id: string;
    eventType: string;
    actor: { id: string; name: string; avatarColor: string } | null;
    payload: any;
    createdAt: string;
  }[];
  payload: any;
  createdAt: string;
  updatedAt: string;
  dueAt: string | null;
}

const EVENT_LABELS: Record<string, string> = {
  created: "Created",
  status_changed: "Status changed",
  ack: "Acknowledged",
  note: "Note added",
  assignment_added: "Assignment added",
  escalated: "Escalated",
};

export function CaseDetailDrawer({ caseId, open, onClose, onCaseUpdated }: CaseDetailProps) {
  const [detail, setDetail] = useState<CaseDetail | null>(null);
  const [noteText, setNoteText] = useState("");
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);
  const { toast } = useToast();

  // Track which caseId we've fetched/are fetching so we don't refetch unnecessarily.
  const [loadedCaseId, setLoadedCaseId] = useState<string | null>(null);
  const loading = open && caseId && caseId !== loadedCaseId;

  useEffect(() => {
    if (!caseId || !open) return;
    if (caseId === loadedCaseId) return;
    let cancelled = false;
    fetch(`/api/cases/${caseId}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.case) {
          setDetail(data.case);
          setLoadedCaseId(caseId);
        }
      })
      .catch((e) => {
        console.error(e);
        if (!cancelled) toast({ title: "Failed to load case", variant: "destructive" });
      });
    return () => {
      cancelled = true;
    };
  }, [caseId, open, loadedCaseId, toast]);

  const handleClose = () => {
    setDetail(null);
    setLoadedCaseId(null);
    setNoteText("");
    setStatusDialogOpen(false);
    setSelectedStatus(null);
    onClose();
  };

  const handleAck = async () => {
    if (!caseId) return;
    const res = await fetch(`/api/cases/${caseId}/ack`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: "" }),
    });
    if (res.ok) {
      toast({ title: "Acknowledged", description: "Marked as acknowledged." });
      onCaseUpdated();
      // Reload detail
      const data = await fetch(`/api/cases/${caseId}`).then((r) => r.json());
      if (data.case) setDetail(data.case);
    } else {
      toast({ title: "Failed to acknowledge", variant: "destructive" });
    }
  };

  const handleAddNote = async () => {
    if (!caseId || !noteText.trim()) return;
    const res = await fetch(`/api/cases/${caseId}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: noteText.trim(), eventType: "note" }),
    });
    if (res.ok) {
      setNoteText("");
      toast({ title: "Note added" });
      const data = await fetch(`/api/cases/${caseId}`).then((r) => r.json());
      if (data.case) setDetail(data.case);
      onCaseUpdated();
    } else {
      toast({ title: "Failed to add note", variant: "destructive" });
    }
  };

  const handleStatusChange = async () => {
    if (!caseId || !selectedStatus) return;
    const res = await fetch(`/api/cases/${caseId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: selectedStatus }),
    });
    if (res.ok) {
      toast({ title: "Status updated", description: `→ ${STATUS_LABELS[selectedStatus]}` });
      setStatusDialogOpen(false);
      const data = await fetch(`/api/cases/${caseId}`).then((r) => r.json());
      if (data.case) setDetail(data.case);
      onCaseUpdated();
    } else {
      toast({ title: "Failed to update status", variant: "destructive" });
    }
  };

  return (
    <Sheet open={open} onOpenChange={(v) => !v && handleClose()}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-2xl p-0 flex flex-col"
        onInteractOutside={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        <SheetHeader className="px-4 sm:px-6 py-4 border-b bg-card flex-shrink-0">
          {loading ? (
            <div className="space-y-2">
              <div className="h-4 w-3/4 bg-slate-200 rounded animate-pulse" />
              <div className="h-3 w-1/2 bg-slate-100 rounded animate-pulse" />
            </div>
          ) : detail ? (
            <>
              <div className="flex items-center gap-2 flex-wrap mb-2">
                <PriorityBadge priority={detail.priority} />
                <StatusBadge status={detail.status} />
                <span className="text-xs text-slate-500 uppercase tracking-wide font-medium">
                  {detail.type}
                </span>
              </div>
              <SheetTitle className="text-base sm:text-lg leading-snug">
                {detail.title}
              </SheetTitle>
              <SheetDescription className="text-xs">
                {detail.patientMrn && (
                  <span className="font-mono">{detail.patientMrn}</span>
                )}
                {detail.patientName && (
                  <> · {detail.patientName}</>
                )}
                {detail.ward && (
                  <> · {detail.ward.name}</>
                )}
              </SheetDescription>
            </>
          ) : (
            <SheetTitle>Case not found</SheetTitle>
          )}
        </SheetHeader>

        {detail && (
          <ScrollArea className="flex-1">
            <div className="px-4 sm:px-6 py-4 space-y-6">
              {/* Action bar */}
              <div className="flex flex-wrap gap-2">
                {detail.myAssignment && !detail.myAssignment.ackAt && (
                  <Button onClick={handleAck} size="sm" className="bg-teal-600 hover:bg-teal-700">
                    <CheckCircle2 className="h-4 w-4 mr-1" />
                    Acknowledge as {ROLE_LABELS[detail.myAssignment.role] || detail.myAssignment.role}
                  </Button>
                )}
                {detail.isOwner && (
                  <Button
                    onClick={() => {
                      setSelectedStatus(detail.status);
                      setStatusDialogOpen(true);
                    }}
                    variant="outline"
                    size="sm"
                  >
                    <Activity className="h-4 w-4 mr-1" />
                    Update status
                  </Button>
                )}
                {detail.dueAt && (
                  <span className="ml-auto inline-flex items-center text-xs text-slate-600 self-center">
                    <Clock className="h-3 w-3 mr-1" />
                    Due {format(new Date(detail.dueAt), "d MMM, h:mm a")}
                  </span>
                )}
              </div>

              {/* Details panel */}
              {detail.payload && Object.keys(detail.payload).length > 0 && (
                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                    Details
                  </h3>
                  <div className="bg-slate-50 rounded-md p-3 text-sm space-y-1.5">
                    {Object.entries(detail.payload).map(([k, v]) => (
                      <div key={k} className="grid grid-cols-3 gap-2">
                        <span className="text-slate-500 text-xs capitalize">
                          {k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}
                        </span>
                        <span className="col-span-2 text-slate-800 break-words">
                          {typeof v === "object" ? (
                            <ul className="space-y-0.5">
                              {Object.entries(v as object).map(([fk, fv]) => (
                                <li key={fk}>
                                  <span className="text-slate-500">{fk}:</span>{" "}
                                  <span>{String(fv)}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            String(v)
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* GL AI Drafter — only for GL cases */}
              {detail.type === "gl" && (
                <section>
                  <GlDrafter caseId={detail.id} />
                </section>
              )}

              {/* SBAR handover brief — for anyone who isn't the owner (covering/interested staff) */}
              {!detail.isOwner && (
                <section>
                  <HandoverBrief caseId={detail.id} />
                </section>
              )}

              {/* Assignments */}
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2 flex items-center gap-1">
                  <UserCircle className="h-3.5 w-3.5" />
                  People ({detail.assignments.length})
                </h3>
                <div className="space-y-2">
                  {detail.assignments.map((a) => (
                    <div key={a.id} className="flex items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <UserAvatar name={a.user.name} color={a.user.avatarColor} size="sm" />
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate">{a.user.name}</div>
                          <div className="text-xs text-slate-500 truncate">
                            {ROLE_LABELS[a.role] || a.role}
                            {a.user.department && ` · ${a.user.department}`}
                          </div>
                        </div>
                      </div>
                      {a.ackAt ? (
                        <span className="inline-flex items-center gap-1 text-xs text-teal-700 font-medium flex-shrink-0">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Acked
                        </span>
                      ) : (
                        <span className="text-xs text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded flex-shrink-0">
                          Pending
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              <Separator />

              {/* Activity / events */}
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3 flex items-center gap-1">
                  <Activity className="h-3.5 w-3.5" />
                  Activity
                </h3>
                <div className="space-y-3">
                  {detail.events.map((e, idx) => (
                    <div key={e.id} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        {e.actor ? (
                          <UserAvatar name={e.actor.name} color={e.actor.avatarColor} size="xs" />
                        ) : (
                          <div className="h-5 w-5 rounded-full bg-slate-200" />
                        )}
                        {idx < detail.events.length - 1 && (
                          <div className="w-px h-6 bg-slate-200 mt-1" />
                        )}
                      </div>
                      <div className="flex-1 pb-2">
                        <div className="text-sm">
                          <span className="font-medium text-slate-900">
                            {e.actor?.name || "System"}
                          </span>{" "}
                          <span className="text-slate-600">
                            {EVENT_LABELS[e.eventType] || e.eventType}
                          </span>
                        </div>
                        {e.payload?.note && (
                          <div className="text-sm text-slate-700 mt-0.5 bg-slate-50 px-2 py-1 rounded">
                            {e.payload.note}
                          </div>
                        )}
                        {e.payload?.from && e.payload?.to && (
                          <div className="text-xs text-slate-500 mt-0.5">
                            {STATUS_LABELS[e.payload.from] || e.payload.from} → {STATUS_LABELS[e.payload.to] || e.payload.to}
                          </div>
                        )}
                        <div className="text-xs text-slate-400 mt-0.5">
                          {formatDistanceToNow(new Date(e.createdAt))} ago
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <Separator />

              {/* Add note */}
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2 flex items-center gap-1">
                  <MessageSquare className="h-3.5 w-3.5" />
                  Add note
                </h3>
                <div className="space-y-2">
                  <Textarea
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Type an update for the team..."
                    rows={3}
                    className="resize-none"
                  />
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <VoiceNote
                      onTranscript={(text, isFinal) => {
                        if (isFinal) {
                          setNoteText((prev) => (prev ? `${prev} ${text}` : text));
                        }
                      }}
                    />
                    <Button
                      onClick={handleAddNote}
                      disabled={!noteText.trim()}
                      size="sm"
                    >
                      <Send className="h-3.5 w-3.5 mr-1" />
                      Post note
                    </Button>
                  </div>
                </div>
              </section>
            </div>
          </ScrollArea>
        )}
      </SheetContent>

      {/* Status change dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent className="max-w-md" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Update status</DialogTitle>
            <DialogDescription>
              Choose the new status for this case. The change will be logged in the audit trail.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            {(detail ? CASE_STATUSES[detail.type] : []).map((s) => (
              <button
                key={s}
                onClick={() => setSelectedStatus(s)}
                className={cn(
                  "text-left p-3 rounded-md border text-sm transition-colors",
                  selectedStatus === s
                    ? "border-teal-500 bg-teal-50 text-teal-900"
                    : "border-slate-200 hover:border-slate-300"
                )}
              >
                {STATUS_LABELS[s] || s}
              </button>
            ))}
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setStatusDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleStatusChange} disabled={!selectedStatus}>
              Update
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Sheet>
  );
}
