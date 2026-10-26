"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, RefreshCw, Activity, Calendar, Shield, LogOut, Filter, List, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UserAvatar } from "@/components/wardflow/badges";
import { DashboardStats } from "@/components/wardflow/dashboard-stats";
import { TabNav, type ModuleKey } from "@/components/wardflow/tab-nav";
import { CaseCard, type CaseListItem } from "@/components/wardflow/case-card";
import { CaseDetailDrawer } from "@/components/wardflow/case-detail-drawer";
import { CreateCaseDialog } from "@/components/wardflow/create-case-dialog";
import { LeaveCalendar } from "@/components/wardflow/leave-calendar";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type FilterKey = "all" | "mine" | "attention";
type LeaveView = "list" | "calendar";
const FILTER_LABELS: Record<FilterKey, string> = {
  all: "All cases",
  mine: "My cases",
  attention: "Needs my attention",
};

interface DashboardData {
  user: {
    id: string;
    name: string;
    role: string;
    department: string | null;
    avatarColor: string;
    email: string;
  };
  modules: { type: ModuleKey; total: number; needsAttention: number; myOwned: number }[];
  totals: {
    needsAttention: number;
    myOwned: number;
    myAssignments: number;
    pendingNotifications: number;
  };
}

export default function Home() {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [activeModule, setActiveModule] = useState<ModuleKey>("leave");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [leaveView, setLeaveView] = useState<LeaveView>("list");
  const [cases, setCases] = useState<CaseListItem[]>([]);
  const [loadingCases, setLoadingCases] = useState(false);
  const [drawerCaseId, setDrawerCaseId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isOnline, setIsOnline] = useState(true);
  const { toast } = useToast();

  // Offline detection — robustness: doctors must know when actions can't reach the server
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    setIsOnline(navigator.onLine);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard");
      const data = await res.json();
      if (data.user) setDashboard(data);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const loadCases = useCallback(async () => {
    setLoadingCases(true);
    try {
      const res = await fetch(`/api/cases?type=${activeModule}&filter=${filter}`);
      const data = await res.json();
      setCases(data.cases || []);
    } catch (e) {
      console.error(e);
      toast({ title: "Failed to load cases", variant: "destructive" });
    } finally {
      setLoadingCases(false);
    }
  }, [activeModule, filter, toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    loadCases();
  }, [loadCases]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/seed", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        toast({
          title: "Demo data seeded",
          description: `${data.users} users, ${data.cases} cases, ${data.wards} ward.`,
        });
        await loadDashboard();
        await loadCases();
        setRefreshKey((k) => k + 1);
      } else {
        throw new Error(data.error);
      }
    } catch (e: any) {
      toast({ title: "Seed failed", description: e.message, variant: "destructive" });
    } finally {
      setSeeding(false);
    }
  };

  const handleCaseClick = (id: string) => {
    setDrawerCaseId(id);
    setDrawerOpen(true);
  };

  const handleCaseUpdated = useCallback(() => {
    loadDashboard();
    loadCases();
    setRefreshKey((k) => k + 1);
  }, [loadDashboard, loadCases]);

  const counts = (["leave", "gl", "discharge"] as ModuleKey[]).reduce(
    (acc, key) => {
      const m = dashboard?.modules.find((m) => m.type === key);
      acc[key] = {
        total: m?.total || 0,
        needsAttention: m?.needsAttention || 0,
      };
      return acc;
    },
    {} as Record<ModuleKey, { total: number; needsAttention: number }>
  );

  const hasAnyData = dashboard?.totals.myOwned !== undefined && (dashboard.totals.myOwned > 0 || dashboard.totals.myAssignments > 0 || cases.length > 0 || dashboard.totals.needsAttention > 0);
  const showEmptyState = !hasAnyData && !loadingCases && cases.length === 0;

  return (
    <div className="min-h-screen flex flex-col garden-bg relative">
      {/* Ambient floating petals — decorative, pointer-events-none, aria-hidden */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="garden-float absolute top-[12%] left-[6%] h-16 w-16 rounded-full bg-[#d9a3a9]/10 blur-2xl" />
        <div className="garden-float absolute top-[45%] right-[8%] h-24 w-24 rounded-full bg-[#a48fc0]/10 blur-3xl" style={{ animationDelay: "-4s" }} />
        <div className="garden-float absolute bottom-[18%] left-[30%] h-20 w-20 rounded-full bg-[#5f8d75]/10 blur-2xl" style={{ animationDelay: "-8s" }} />
      </div>

      {/* Offline banner */}
      {!isOnline && (
        <div className="bg-amber-100 border-b border-amber-200 text-amber-900 text-xs px-4 py-2 text-center sticky top-0 z-50">
          You're offline — actions will fail until the connection returns. Your data is safe.
        </div>
      )}

      {/* Header */}
      <header className="border-b bg-white/85 backdrop-blur-md sticky top-0 z-40 shadow-[0_1px_0_rgba(61,74,62,0.04)]">
        <div className="mx-auto max-w-6xl px-3 sm:px-4 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-[#5f8d75] to-[#40573f] flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-sm">
              W
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm sm:text-base text-[#3d4a3e] truncate">
                WardFlow
              </div>
              <div className="text-[10px] sm:text-xs text-[#7a8579] truncate">
                Coordination app for doctors
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSeed}
              disabled={seeding}
              className="text-xs"
              title="Reset demo data"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", seeding && "animate-spin")} />
              <span className="hidden sm:inline ml-1">Reset demo</span>
            </Button>
            {dashboard?.user && (
              <div className="flex items-center gap-2 px-2 py-1 rounded-xl bg-[#eef3ec]">
                <UserAvatar
                  name={dashboard.user.name}
                  color={dashboard.user.avatarColor}
                  size="sm"
                />
                <div className="hidden sm:block min-w-0">
                  <div className="text-xs font-medium text-slate-900 truncate">
                    {dashboard.user.name}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {dashboard.user.role} · {dashboard.user.department}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Tab nav */}
      <TabNav active={activeModule} onChange={setActiveModule} counts={counts} />

      {/* Main content */}
      <main className="flex-1 mx-auto max-w-6xl w-full px-3 sm:px-4 py-4 sm:py-6 space-y-4">
        {/* Dashboard stats */}
        {dashboard && (
          <DashboardStats totals={dashboard.totals} />
        )}

        {/* Action bar */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            {activeModule === "leave" ? (
              <>
                {/* View toggle for leave */}
                <div className="inline-flex items-center bg-slate-100 rounded-md p-0.5">
                  <button
                    onClick={() => setLeaveView("list")}
                    className={cn(
                      "inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors",
                      leaveView === "list" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-800"
                    )}
                  >
                    <List className="h-3.5 w-3.5" />
                    List
                  </button>
                  <button
                    onClick={() => setLeaveView("calendar")}
                    className={cn(
                      "inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors",
                      leaveView === "calendar" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-800"
                    )}
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    Calendar
                  </button>
                </div>
                {leaveView === "list" && (
                  <Select value={filter} onValueChange={(v) => setFilter(v as FilterKey)}>
                    <SelectTrigger className="h-8 w-[180px] text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(FILTER_LABELS) as FilterKey[]).map((k) => (
                        <SelectItem key={k} value={k}>
                          {FILTER_LABELS[k]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </>
            ) : (
              <>
                <Filter className="h-4 w-4 text-slate-400" />
                <Select value={filter} onValueChange={(v) => setFilter(v as FilterKey)}>
                  <SelectTrigger className="h-8 w-[180px] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(FILTER_LABELS) as FilterKey[]).map((k) => (
                      <SelectItem key={k} value={k}>
                        {FILTER_LABELS[k]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            )}
          </div>
          <Button
            onClick={() => setCreateOpen(true)}
            size="sm"
            className="bg-[#5f8d75] hover:bg-[#4d7560] rounded-xl shadow-sm"
          >
            <Plus className="h-4 w-4 mr-1" />
            <span className="hidden sm:inline">New</span>{" "}
            {activeModule === "leave" ? "leave" : activeModule === "gl" ? "GL" : "discharge"}
          </Button>
        </div>

        {/* Cases list or Calendar */}
        {activeModule === "leave" && leaveView === "calendar" ? (
          <LeaveCalendar onCaseClick={handleCaseClick} refreshKey={refreshKey} />
        ) : loadingCases ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 bg-white border border-slate-200 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : cases.length === 0 ? (
          <div className="text-center py-12 px-4">
            {showEmptyState ? (
              <div className="space-y-4 max-w-md mx-auto bloom-in">
                <div className="h-14 w-14 mx-auto rounded-2xl bg-gradient-to-br from-[#5f8d75]/20 to-[#d9a3a9]/20 flex items-center justify-center">
                  <Activity className="h-7 w-7 text-[#5f8d75]" />
                </div>
                <div>
                  <h3 className="font-medium text-[#3d4a3e] mb-1">
                    Welcome to WardFlow
                  </h3>
                  <p className="text-sm text-[#7a8579]">
                    This is a prototype coordination app for the three biggest pain points:
                    leave notifications, GL tracking, and discharge coordination.
                    Load demo data to explore the workflow.
                  </p>
                </div>
                <Button onClick={handleSeed} disabled={seeding} className="bg-[#5f8d75] hover:bg-[#4d7560] rounded-xl">
                  <RefreshCw className={cn("h-4 w-4 mr-1", seeding && "animate-spin")} />
                  Load demo data
                </Button>
              </div>
            ) : (
              <div className="text-sm text-slate-500 py-8">
                No cases match this filter.
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-2 sm:gap-3 bloom-stagger">
            {cases.map((c) => (
              <CaseCard
                key={c.id}
                caseItem={c}
                onClick={() => handleCaseClick(c.id)}
              />
            ))}
          </div>
        )}

        {/* Footer note */}
        <div className="text-center text-[11px] text-[#7a8579]/70 py-6">
          WardFlow prototype · All actions logged · Single-ward pilot scope
        </div>
      </main>

      {/* Drawer for case detail */}
      <CaseDetailDrawer
        caseId={drawerCaseId}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onCaseUpdated={handleCaseUpdated}
      />

      {/* Create case dialog */}
      <CreateCaseDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        moduleType={activeModule}
        onCreated={handleCaseUpdated}
      />
    </div>
  );
}
