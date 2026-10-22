"use client";

import { cn } from "@/lib/utils";
import {
  STATUS_COLORS,
  STATUS_LABELS,
  PRIORITY_COLORS,
  PRIORITY_LABELS,
  PRIORITY_DOT,
  type Priority,
} from "@/lib/constants";

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const colorClass = STATUS_COLORS[status] || "bg-slate-100 text-slate-700 border-slate-200";
  const label = STATUS_LABELS[status] || status;
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full border",
        colorClass,
        className
      )}
    >
      {label}
    </span>
  );
}

export function PriorityBadge({ priority, className }: { priority: Priority; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide rounded",
        PRIORITY_COLORS[priority],
        className
      )}
      title={`Priority: ${PRIORITY_LABELS[priority]}`}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", PRIORITY_DOT[priority])} />
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

export function UserAvatar({
  name,
  color,
  size = "sm",
}: {
  name: string;
  color: string;
  size?: "xs" | "sm" | "md" | "lg";
}) {
  const initials = name
    .split(" ")
    .filter((p) => p.length > 0 && !["Dr.", "Mr.", "Madam", "Encik", "Sister", "Pharmacist"].includes(p))
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const sizes = {
    xs: "h-5 w-5 text-[10px]",
    sm: "h-7 w-7 text-xs",
    md: "h-9 w-9 text-sm",
    lg: "h-12 w-12 text-base",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full text-white font-semibold ring-2 ring-white",
        sizes[size]
      )}
      style={{ backgroundColor: color }}
      title={name}
    >
      {initials || "?"}
    </span>
  );
}
