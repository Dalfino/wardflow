"use client";

import { useState, useEffect, useCallback } from "react";
import { ChevronLeft, ChevronRight, CalendarDays, AlertTriangle, CheckCircle2, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { UserAvatar, StatusBadge } from "./badges";
import { STATUS_LABELS } from "@/lib/constants";
import { format, isToday, isSameDay } from "date-fns";

interface CalendarEntry {
  id: string;
  status: string;
  title: string;
  doctor: { id: string; name: string; role: string; avatarColor: string; department: string | null };
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  ward: { id: string; name: string; code: string } | null;
  cover: { id: string; name: string; role: string; avatarColor: string } | null;
  coverAcked: boolean;
  isTodayActive?: boolean;
}

interface CalendarData {
  month: { year: number; month: number; label: string };
  byDay: Record<string, CalendarEntry[]>;
  today: { date: string; absentees: CalendarEntry[] };
  upcoming: CalendarEntry[];
}

interface LeaveCalendarProps {
  onCaseClick?: (caseId: string) => void;
  refreshKey?: number;
}

export function LeaveCalendar({ onCaseClick, refreshKey = 0 }: LeaveCalendarProps) {
  const [data, setData] = useState<CalendarData | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/calendar?month=${currentMonth}`);
      const d = await res.json();
      setData(d);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [currentMonth]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const [year, monthNum] = currentMonth.split("-").map(Number);
  const firstDay = new Date(year, monthNum - 1, 1);
  const lastDay = new Date(year, monthNum, 0);
  const startWeekday = firstDay.getDay(); // 0=Sun
  const daysInMonth = lastDay.getDate();

  // Build grid cells (including leading blanks)
  const cells: (Date | null)[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, monthNum - 1, d));
  while (cells.length % 7 !== 0) cells.push(null);

  const goPrev = () => {
    const d = new Date(year, monthNum - 2, 1);
    setCurrentMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };
  const goNext = () => {
    const d = new Date(year, monthNum, 1);
    setCurrentMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };
  const goToday = () => {
    const now = new Date();
    setCurrentMonth(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  };

  const monthLabel = firstDay.toLocaleString("en-US", { month: "long", year: "numeric" });
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div className="space-y-4">
      {/* Today snapshot */}
      {data && (
        <TodaySnapshot today={data.today} upcoming={data.upcoming} onCaseClick={onCaseClick} />
      )}

      {/* Calendar card */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {/* Month nav */}
        <div className="flex items-center justify-between px-3 sm:px-4 py-3 border-b bg-slate-50">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-teal-700" />
            <span className="font-semibold text-slate-900 text-sm sm:text-base">{monthLabel}</span>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={goToday} className="text-xs h-8">
              Today
            </Button>
            <Button variant="ghost" size="icon" onClick={goPrev} className="h-8 w-8">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={goNext} className="h-8 w-8">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Weekday header */}
        <div className="grid grid-cols-7 border-b bg-slate-50">
          {weekdays.map((d) => (
            <div key={d} className="text-[10px] sm:text-xs font-semibold text-slate-500 uppercase py-2 text-center">
              {d}
            </div>
          ))}
        </div>

        {/* Day grid */}
        <div className="grid grid-cols-7">
          {loading ? (
            Array.from({ length: 35 }).map((_, i) => (
              <div key={i} className="aspect-square sm:aspect-[4/3] border-r border-b border-slate-100 p-1.5">
                <Skeleton className="h-3 w-3" />
              </div>
            ))
          ) : (
            cells.map((date, i) => {
              if (!date) {
                return <div key={i} className="aspect-square sm:aspect-[4/3] border-r border-b border-slate-100 bg-slate-50/50" />;
              }
              const key = date.toISOString().slice(0, 10);
              const entries = data?.byDay[key] || [];
              const todayHighlight = isToday(date);
              const hasUnackedCover = entries.some((e) => e.cover && !e.coverAcked && e.status !== "completed");

              return (
                <Popover key={i}>
                  <PopoverTrigger asChild>
                    <button
                      onClick={() => setSelectedDay(key)}
                      className={cn(
                        "aspect-square sm:aspect-[4/3] border-r border-b border-slate-100 p-1 sm:p-1.5 text-left align-top flex flex-col gap-1 transition-colors",
                        "hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-500",
                        todayHighlight && "bg-teal-50/40",
                        entries.length > 0 && !todayHighlight && "bg-amber-50/30"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            "text-[11px] sm:text-xs font-medium",
                            todayHighlight
                              ? "inline-flex items-center justify-center h-5 w-5 rounded-full bg-teal-700 text-white"
                              : "text-slate-700"
                          )}
                        >
                          {date.getDate()}
                        </span>
                        {hasUnackedCover && (
                          <AlertTriangle className="h-3 w-3 text-rose-500" />
                        )}
                      </div>
                      {/* Avatar stack — up to 3 visible, "+N" overflow */}
                      <div className="flex flex-wrap gap-0.5 flex-1 content-start">
                        {entries.slice(0, 3).map((e) => (
                          <UserAvatar
                            key={e.id}
                            name={e.doctor.name}
                            color={e.doctor.avatarColor}
                            size="xs"
                          />
                        ))}
                        {entries.length > 3 && (
                          <span className="inline-flex items-center justify-center text-[10px] font-semibold h-5 px-1 rounded bg-slate-100 text-slate-600">
                            +{entries.length - 3}
                          </span>
                        )}
                      </div>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-80 p-0" align="start">
                    <DayDetail
                      date={date}
                      entries={entries}
                      onCaseClick={(id) => {
                        onCaseClick?.(id);
                      }}
                    />
                  </PopoverContent>
                </Popover>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

// ---- Today snapshot card ----
function TodaySnapshot({
  today,
  upcoming,
  onCaseClick,
}: {
  today: { date: string; absentees: CalendarEntry[] };
  upcoming: CalendarEntry[];
  onCaseClick?: (id: string) => void;
}) {
  const activeToday = today.absentees.filter((e) => e.isTodayActive);
  const unacked = activeToday.filter((e) => e.cover && !e.coverAcked);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
      {/* Today */}
      <div className={cn(
        "border rounded-lg p-3 sm:p-4",
        unacked.length > 0 ? "border-rose-200 bg-rose-50" : activeToday.length > 0 ? "border-amber-200 bg-amber-50" : "border-emerald-200 bg-emerald-50"
      )}>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Today's coverage
          </h3>
          {unacked.length > 0 ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
              <AlertTriangle className="h-3 w-3" />
              {unacked.length} unacked
            </span>
          ) : activeToday.length > 0 ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
              <UserCheck className="h-3 w-3" />
              All covered
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3 w-3" />
              Full strength
            </span>
          )}
        </div>
        {activeToday.length === 0 ? (
          <p className="text-xs text-slate-600">
            No doctors on leave today. Full ward coverage.
          </p>
        ) : (
          <ul className="space-y-2">
            {activeToday.map((e) => (
              <li
                key={e.id}
                className="flex items-center gap-2 text-xs cursor-pointer hover:bg-white/60 rounded p-1 -m-1"
                onClick={() => onCaseClick?.(e.id)}
              >
                <UserAvatar name={e.doctor.name} color={e.doctor.avatarColor} size="xs" />
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-slate-900 truncate">{e.doctor.name}</div>
                  <div className="text-[10px] text-slate-500">{e.leaveType}</div>
                </div>
                <div className="text-right">
                  {e.cover ? (
                    <>
                      <div className="text-[10px] text-slate-500">Cover</div>
                      <div className="flex items-center gap-1 justify-end">
                        <UserAvatar name={e.cover.name} color={e.cover.avatarColor} size="xs" />
                        {e.coverAcked ? (
                          <CheckCircle2 className="h-3 w-3 text-teal-600" />
                        ) : (
                          <AlertTriangle className="h-3 w-3 text-rose-500" />
                        )}
                      </div>
                    </>
                  ) : (
                    <span className="text-[10px] text-rose-600 font-medium">No cover</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Upcoming (7 days) */}
      <div className="border border-slate-200 bg-white rounded-lg p-3 sm:p-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Upcoming (7 days)
          </h3>
          <span className="text-xs text-slate-500">{upcoming.length} planned</span>
        </div>
        {upcoming.length === 0 ? (
          <p className="text-xs text-slate-500 italic">No upcoming leaves in the next 7 days.</p>
        ) : (
          <ul className="space-y-2 max-h-32 overflow-y-auto">
            {upcoming.map((e) => {
              const start = new Date(e.startDate);
              const days = Math.ceil((start.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
              return (
                <li
                  key={e.id}
                  className="flex items-center gap-2 text-xs cursor-pointer hover:bg-slate-50 rounded p-1 -m-1"
                  onClick={() => onCaseClick?.(e.id)}
                >
                  <UserAvatar name={e.doctor.name} color={e.doctor.avatarColor} size="xs" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-slate-900 truncate">{e.doctor.name}</div>
                    <div className="text-[10px] text-slate-500">
                      {e.leaveType} · starts {format(start, "d MMM")}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-medium text-slate-700">
                      in {days} day{days !== 1 ? "s" : ""}
                    </div>
                    {e.cover ? (
                      <div className="flex items-center gap-0.5 justify-end mt-0.5">
                        <UserAvatar name={e.cover.name} color={e.cover.avatarColor} size="xs" />
                        {e.coverAcked ? (
                          <CheckCircle2 className="h-3 w-3 text-teal-600" />
                        ) : (
                          <span className="text-[10px] text-amber-600">pending</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-[10px] text-rose-600">no cover</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

// ---- Day detail popover content ----
function DayDetail({
  date,
  entries,
  onCaseClick,
}: {
  date: Date;
  entries: CalendarEntry[];
  onCaseClick: (id: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="px-3 py-2 border-b bg-slate-50">
        <div className="text-xs font-semibold text-slate-700">
          {format(date, "EEEE, d MMM yyyy")}
        </div>
        <div className="text-[11px] text-slate-500 mt-0.5">
          {entries.length === 0
            ? "No doctors on leave"
            : `${entries.length} doctor${entries.length !== 1 ? "s" : ""} on leave`}
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="p-4 text-center text-xs text-slate-500">
          <CheckCircle2 className="h-5 w-5 text-emerald-500 mx-auto mb-1" />
          Ward at full strength
        </div>
      ) : (
        <ul className="max-h-72 overflow-y-auto">
          {entries.map((e) => (
            <li
              key={e.id}
              onClick={() => onCaseClick(e.id)}
              className="px-3 py-2 border-b last:border-b-0 hover:bg-slate-50 cursor-pointer"
            >
              <div className="flex items-center gap-2 mb-1">
                <UserAvatar name={e.doctor.name} color={e.doctor.avatarColor} size="xs" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-slate-900 truncate">
                    {e.doctor.name}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {e.leaveType}
                    {e.ward && ` · ${e.ward.code}`}
                  </div>
                </div>
                <StatusBadge status={e.status} />
              </div>
              {e.cover ? (
                <div className="flex items-center gap-1 text-[11px] text-slate-600 pl-6">
                  <span className="text-slate-500">Cover:</span>
                  <UserAvatar name={e.cover.name} color={e.cover.avatarColor} size="xs" />
                  <span className="font-medium text-slate-700">{e.cover.name}</span>
                  {e.coverAcked ? (
                    <span className="inline-flex items-center gap-0.5 text-teal-700">
                      <CheckCircle2 className="h-3 w-3" /> acked
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 text-rose-600">
                      <AlertTriangle className="h-3 w-3" /> pending
                    </span>
                  )}
                </div>
              ) : (
                <div className="pl-6 text-[11px] text-rose-600 font-medium">
                  No cover assigned — flag to HOD
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
