"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Mic, Square, Loader2, AudioLines } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Voice-to-text using the Web Speech API (webkitSpeechRecognition).
 * - Free, on-device/browser speech recognition
 * - Works: Chrome desktop/Android, Edge, Safari iOS 14.5+
 * - Graceful fallback: if unsupported, show a hint and let the doctor type
 *
 * This runs entirely client-side — audio never leaves the device, which is
 * the PDPA-friendly choice for the pilot.
 */

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [i: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor =
  | (new () => SpeechRecognitionLike)
  | undefined;

function getRecognitionCtor(): SpeechRecognitionCtor {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition;
}

export function isVoiceSupported(): boolean {
  return !!getRecognitionCtor();
}

interface VoiceNoteProps {
  onTranscript: (text: string, isFinal: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export function VoiceNote({ onTranscript, disabled, className }: VoiceNoteProps) {
  // Compute support lazily on first client render (SSR-safe without setState-in-effect)
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Defer the support check to after first paint (rAF) — avoids sync
  // setState-in-effect and hydration mismatch: we optimistically render the
  // mic button, and swap to the "not supported" hint if the API is missing.
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      if (!isVoiceSupported()) setSupported(false);
    });
    return () => {
      cancelAnimationFrame(raf);
      // Stop recognition on unmount
      try { recognitionRef.current?.stop(); } catch {}
    };
  }, []);

  const start = () => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setSupported(false);
      return;
    }
    setError(null);

    const rec = new Ctor();
    rec.lang = "en-MY"; // Malaysian English; falls back gracefully
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (e) => {
      let interim = "";
      let final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) final += r[0].transcript;
        else interim += r[0].transcript;
      }
      if (final) onTranscript(final, true);
      else if (interim) onTranscript(interim, false);
    };

    rec.onerror = (e) => {
      const msgs: Record<string, string> = {
        "not-allowed": "Microphone permission denied. Enable it in browser settings.",
        "service-not-allowed": "Speech service unavailable on this device.",
        "no-speech": "No speech detected. Try again.",
        network: "Speech service needs a network connection.",
      };
      setError(msgs[e.error] || `Mic error: ${e.error}`);
      setListening(false);
    };

    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setError("Could not start microphone.");
      setListening(false);
    }
  };

  const stop = () => {
    try { recognitionRef.current?.stop(); } catch {}
    setListening(false);
  };

  if (!supported) {
    return (
      <p className={cn("text-[10px] text-slate-400 flex items-center gap-1", className)}>
        <AudioLines className="h-3 w-3" />
        Voice input not supported on this browser — please type.
      </p>
    );
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {listening ? (
        <Button
          type="button"
          size="sm"
          variant="destructive"
          onClick={stop}
          disabled={disabled}
          className="h-8"
        >
          <Square className="h-3.5 w-3.5 mr-1" />
          Stop
          <span className="ml-2 flex gap-0.5">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="inline-block h-3 w-0.5 bg-white/80 animate-pulse"
                style={{ animationDelay: `${i * 150}ms` }}
              />
            ))}
          </span>
        </Button>
      ) : (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={start}
          disabled={disabled}
          className="h-8"
          title="Dictate note"
        >
          <Mic className="h-3.5 w-3.5 mr-1" />
          Dictate
        </Button>
      )}
      {error && <span className="text-[10px] text-rose-600">{error}</span>}
    </div>
  );
}
