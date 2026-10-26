"use client";

import { Calendar, Shield, LogOut, Bell } from "lucide-react";
import type { CaseType } from "@/lib/constants";
import { cn } from "@/lib/utils";

export type ModuleKey = CaseType;

const MODULES: { key: ModuleKey; label: string; short: string; icon: typeof Calendar }[] = [
  { key: "leave", label: "Leave & Coverage", short: "Leave", icon: Calendar },
  { key: "gl", label: "Guarantee Letters", short: "GL", icon: Shield },
  { key: "discharge", label: "Discharge", short: "Discharge", icon: LogOut },
];

interface TabNavProps {
  active: ModuleKey;
  onChange: (key: ModuleKey) => void;
  counts: Record<ModuleKey, { total: number; needsAttention: number }>;
}

export function TabNav({ active, onChange, counts }: TabNavProps) {
  return (
    <div className="border-b bg-card sticky top-[57px] z-30">
      <div className="mx-auto max-w-6xl px-2 sm:px-4">
        <nav className="flex gap-1 -mb-px overflow-x-auto" aria-label="Modules">
          {MODULES.map((m) => {
            const Icon = m.icon;
            const c = counts[m.key] || { total: 0, needsAttention: 0 };
            const isActive = active === m.key;
            return (
              <button
                key={m.key}
                onClick={() => onChange(m.key)}
                className={cn(
                  "flex items-center gap-2 px-3 sm:px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
                  isActive
                    ? "border-[#5f8d75] text-[#4d7560]"
                    : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
                )}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{m.label}</span>
                <span className="sm:hidden">{m.short}</span>
                {c.needsAttention > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs font-semibold rounded-full bg-rose-100 text-rose-700">
                    {c.needsAttention}
                  </span>
                )}
                {c.needsAttention === 0 && c.total > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs font-medium rounded-full bg-slate-100 text-slate-600">
                    {c.total}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
