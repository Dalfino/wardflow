"use client";

import { cn } from "@/lib/utils";
import { AlertCircle, FileText, Users, BellRing } from "lucide-react";

interface DashboardStatsProps {
  totals: {
    needsAttention: number;
    myOwned: number;
    myAssignments: number;
    pendingNotifications: number;
  };
}

export function DashboardStats({ totals }: DashboardStatsProps) {
  const stats = [
    {
      label: "Needs attention",
      value: totals.needsAttention,
      icon: AlertCircle,
      color: totals.needsAttention > 0 ? "text-rose-600" : "text-slate-500",
      bg: totals.needsAttention > 0 ? "bg-rose-50 border-rose-200" : "bg-slate-50 border-slate-200",
    },
    {
      label: "My cases",
      value: totals.myOwned,
      icon: FileText,
      color: "text-teal-700",
      bg: "bg-teal-50 border-teal-100",
    },
    {
      label: "Assigned to me",
      value: totals.myAssignments,
      icon: Users,
      color: "text-slate-700",
      bg: "bg-slate-50 border-slate-200",
    },
    {
      label: "Notifications",
      value: totals.pendingNotifications,
      icon: BellRing,
      color: totals.pendingNotifications > 0 ? "text-amber-700" : "text-slate-500",
      bg: totals.pendingNotifications > 0 ? "bg-amber-50 border-amber-200" : "bg-slate-50 border-slate-200",
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
      {stats.map((s) => {
        const Icon = s.icon;
        return (
          <div
            key={s.label}
            className={cn(
              "rounded-lg border p-3 sm:p-4 flex items-center gap-3 transition-colors",
              s.bg
            )}
          >
            <Icon className={cn("h-5 w-5 flex-shrink-0", s.color)} />
            <div className="min-w-0">
              <div className={cn("text-xl sm:text-2xl font-bold leading-none", s.color)}>
                {s.value}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-600 mt-1 truncate">
                {s.label}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
