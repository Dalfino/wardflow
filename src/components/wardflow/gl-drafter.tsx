"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Sparkles, Loader2, Copy, Check, RotateCcw, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface GlDrafterProps {
  caseId: string;
  existingNote?: string;
}

// The ONE AI feature in MVP.
// Async-first: button click → background LLM call → draft appears.
// Doctor reviews, edits, then copies into the GL portal or saves as a note.
export function GlDrafter({ caseId, existingNote = "" }: GlDrafterProps) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(existingNote);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleDraft = async () => {
    setLoading(true);
    setError(null);
    setDraft("");
    setCopied(false);
    try {
      const res = await fetch("/api/ai/gl-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseId, doctorNote: note }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Drafting failed");
      }
      setDraft(data.draft);
      setDurationMs(data.durationMs);
      toast({
        title: "Draft ready",
        description: `Generated in ${(data.durationMs / 1000).toFixed(1)}s. Review and edit before using.`,
      });
    } catch (e: any) {
      setError(e.message);
      toast({ title: "Drafting failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      toast({ title: "Copied to clipboard" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  if (!open) {
    return (
      <div className="border border-teal-200 bg-teal-50/50 rounded-md p-3">
        <div className="flex items-start gap-2">
          <Sparkles className="h-4 w-4 text-teal-700 mt-0.5 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-slate-900">AI-draft this justification</div>
            <p className="text-xs text-slate-600 mt-0.5 mb-2">
              Generates a clinical justification from the case context + your notes. Always review before sending.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setOpen(true)}
              className="border-teal-300 text-teal-700 hover:bg-teal-100"
            >
              <Sparkles className="h-3.5 w-3.5 mr-1" />
              Draft with AI
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="border border-teal-200 bg-teal-50/30 rounded-md p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
          <Sparkles className="h-4 w-4 text-teal-700" />
          AI GL Drafter
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setOpen(false);
            setDraft("");
            setError(null);
          }}
          className="text-xs h-7"
        >
          Close
        </Button>
      </div>

      {/* Doctor's free-text note */}
      <div className="space-y-1.5">
        <Label htmlFor="dr-note" className="text-xs">
          Your clinical notes (optional, but improves the draft)
        </Label>
        <Textarea
          id="dr-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g., Patient had ongoing chest pain overnight, troponin trending up. Cardiology reviewed and recommends urgent angiography."
          rows={3}
          className="resize-none bg-white"
          disabled={loading}
        />
        <p className="text-[10px] text-slate-500">
          Tip: include specific clinical details (vitals, lab trends, exam findings) for a stronger justification.
        </p>
      </div>

      <Button
        onClick={handleDraft}
        disabled={loading}
        size="sm"
        className="w-full bg-teal-700 hover:bg-teal-800"
      >
        {loading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
            Drafting...
          </>
        ) : draft ? (
          <>
            <RotateCcw className="h-3.5 w-3.5 mr-1" />
            Re-draft
          </>
        ) : (
          <>
            <Sparkles className="h-3.5 w-3.5 mr-1" />
            Generate draft
          </>
        )}
      </Button>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2">
          <AlertCircle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
          <div>
            <div className="font-medium">Drafting failed</div>
            <div className="text-rose-600 mt-0.5">{error}</div>
            <div className="text-rose-500 mt-1">You can still write the justification manually below.</div>
          </div>
        </div>
      )}

      {/* Draft result */}
      {draft && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Draft
            </span>
            <div className="flex items-center gap-2">
              {durationMs && (
                <span className="text-[10px] text-slate-400">
                  {(durationMs / 1000).toFixed(1)}s
                </span>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCopy}
                className="h-7 text-xs"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 mr-1 text-teal-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 mr-1" />
                    Copy
                  </>
                )}
              </Button>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded p-3 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto">
            {draft}
          </div>
          <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">
            <strong>Review required.</strong> AI drafts may contain inaccuracies. Edit before sending to the insurer. You are clinically and legally responsible for the final text.
          </p>
        </div>
      )}
    </div>
  );
}
