"use client";

import { Clock, AlertCircle, CheckCircle2, ChevronRight, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusBadge, PriorityBadge, UserAvatar } from "./badges";
import { formatDistanceToNow, isPast } from "date-fns";

export interface CaseListItem {
  id: string;
  type: string;
  status: string;
  priority: "low" | "normal" | "high" | "urgent";
  title: string;
  patientMrn: string | null;
  patientName: string | null;
  ward: { id: string; name: string; code: string } | null;
  createdBy: { id: string; name: string; role: string; avatarColor: string };
  isOwner: boolean;
  myAssignment: { role: string; ackAt: string | null } | null;
  needsMyAck: boolean;
  ownerActionNeeded: boolean;
  needsAttention: boolean;
  dueAt: string | null;
  updatedAt: string;
}

interface CaseCardProps {
  caseItem: CaseListItem;
  onClick: () => void;
}

export function CaseCard({ caseItem, onClick }: CaseCardProps) {
  const dueAt = caseItem.dueAt ? new Date(caseItem.dueAt) : null;
  const isOverdue = dueAt && isPast(dueAt);
  const dueLabel = dueAt
    ? isOverdue
      ? `Overdue by ${formatDistanceToNow(dueAt)}`
      : `Due in ${formatDistanceToNow(dueAt)}`
    : null;

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full text-left bg-white border rounded-xl p-3 sm:p-4 transition-all hover:shadow-md hover:border-[#c8d4c6] focus:outline-none focus:ring-2 focus:ring-[#5f8d75]/40 focus:ring-offset-1 leaf-lift",
        caseItem.needsAttention
          ? "border-l-4 border-l-rose-400 shadow-sm"
          : "border-slate-200"
      )}
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <PriorityBadge priority={caseItem.priority} />
          <StatusBadge status={caseItem.status} />
          {caseItem.needsMyAck && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded">
              <AlertCircle className="h-3 w-3" />
              Needs your ack
            </span>
          )}
          {caseItem.ownerActionNeeded && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded">
              <AlertCircle className="h-3 w-3" />
              Action needed
            </span>
          )}
        </div>
        <ChevronRight className="h-4 w-4 text-slate-400 flex-shrink-0 mt-1" />
      </div>

      <h3 className="text-sm sm:text-base font-medium text-slate-900 mb-2 leading-snug">
        {caseItem.title}
      </h3>

      {caseItem.patientMrn && (
        <div className="text-xs text-slate-600 mb-2 font-mono">
          {caseItem.patientMrn}
          {caseItem.patientName && (
            <span className="font-sans ml-2">· {caseItem.patientName}</span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex items-center gap-2 min-w-0">
          <UserAvatar
            name={caseItem.createdBy.name}
            color={caseItem.createdBy.avatarColor}
            size="xs"
          />
          <span className="truncate">
            {caseItem.isOwner ? "You" : caseItem.createdBy.name}
          </span>
          {caseItem.ward && (
            <>
              <span className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-0.5">
                <MapPin className="h-3 w-3" />
                {caseItem.ward.code}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {dueLabel && (
            <span
              className={cn(
                "inline-flex items-center gap-1",
                isOverdue ? "text-rose-600 font-medium" : "text-slate-500"
              )}
            >
              <Clock className="h-3 w-3" />
              {dueLabel}
            </span>
          )}
          {caseItem.myAssignment?.ackAt && (
            <span className="inline-flex items-center text-[#5f8d75]" title="You've acknowledged">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
