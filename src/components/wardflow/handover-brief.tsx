"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Stethoscope, Loader2, Copy, Check, RotateCcw, AlertCircle, ClipboardList } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { VoiceNote } from "./voice-note";
import { sanitizeText } from "@/lib/validation";

interface HandoverBriefProps {
  caseId: string;
}

/**
 * "Brief me" panel — SBAR handover summary for covering doctors.
 * Async-first: click → background LLM call → structured summary appears.
 * Doctor can voice-dictate a specific question for the AI to focus on.
 */
export function HandoverBrief({ caseId }: HandoverBriefProps) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setSummary("");
    setCopied(false);
    try {
      const res = await fetch("/api/ai/handover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId,
          extraContext: question ? sanitizeText(question) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Handover generation failed");
      setSummary(data.summary);
      setDurationMs(data.durationMs);
      toast({ title: "SBAR brief ready", description: `Generated in ${(data.durationMs / 1000).toFixed(1)}s.` });
    } catch (e: any) {
      setError(e.message);
      toast({ title: "Brief failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      toast({ title: "Copied to clipboard" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  if (!open) {
    return (
      <div className="border border-violet-200 bg-violet-50/50 rounded-md p-3">
        <div className="flex items-start gap-2">
          <Stethoscope className="h-4 w-4 text-violet-700 mt-0.5 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-slate-900">Covering this case?</div>
            <p className="text-xs text-slate-600 mt-0.5 mb-2">
              Get a 60-second SBAR briefing: situation, background, assessment, recommendation — pulled from the case history.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setOpen(true)}
              className="border-violet-300 text-violet-700 hover:bg-violet-100"
            >
              <ClipboardList className="h-3.5 w-3.5 mr-1" />
              Brief me (SBAR)
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="border border-violet-200 bg-violet-50/30 rounded-md p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
          <Stethoscope className="h-4 w-4 text-violet-700" />
          SBAR Handover Brief
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setOpen(false);
            setSummary("");
            setError(null);
          }}
          className="text-xs h-7"
        >
          Close
        </Button>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="handover-q" className="text-xs">
          Specific question (optional) — type or dictate
        </Label>
        <Textarea
          id="handover-q"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g., What do I need to do before the family meeting at 5pm?"
          rows={2}
          className="resize-none bg-white"
          disabled={loading}
        />
        <div className="flex items-center justify-between">
          <VoiceNote
            onTranscript={(text, isFinal) => {
              if (isFinal) setQuestion((q) => (q ? `${q} ${text}` : text));
            }}
            disabled={loading}
          />
          <span className="text-[10px] text-slate-400">Voice stays on your device</span>
        </div>
      </div>

      <Button
        onClick={handleGenerate}
        disabled={loading}
        size="sm"
        className="w-full bg-violet-700 hover:bg-violet-800"
      >
        {loading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
            Reading case history...
          </>
        ) : summary ? (
          <>
            <RotateCcw className="h-3.5 w-3.5 mr-1" />
            Re-generate
          </>
        ) : (
          <>
            <ClipboardList className="h-3.5 w-3.5 mr-1" />
            Generate SBAR brief
          </>
        )}
      </Button>

      {error && (
        <div className="flex items-start gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2">
          <AlertCircle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
          <div>
            <div className="font-medium">Brief failed</div>
            <div className="text-rose-600 mt-0.5">{error}</div>
          </div>
        </div>
      )}

      {summary && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Summary</span>
            <div className="flex items-center gap-2">
              {durationMs && (
                <span className="text-[10px] text-slate-400">{(durationMs / 1000).toFixed(1)}s</span>
              )}
              <Button variant="ghost" size="sm" onClick={handleCopy} className="h-7 text-xs">
                {copied ? (
                  <>
                    <Check className="h-3 w-3 mr-1 text-teal-600" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 mr-1" /> Copy
                  </>
                )}
              </Button>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded p-3 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed max-h-80 overflow-y-auto">
            {summary}
          </div>
          <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">
            <strong>Verify against the chart.</strong> This brief is generated from WardFlow's case history only — it may not reflect the full clinical picture. The covering doctor remains responsible for reviewing the patient's chart.
          </p>
        </div>
      )}
    </div>
  );
}
