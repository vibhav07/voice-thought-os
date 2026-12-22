import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Mic, ArrowUp, Sparkles, Paperclip, Loader2 } from "lucide-react";
import type { LifeProfile } from "../types";
import {
  buildStreamPreviewCards,
  extractSpeechSegments,
  tokenizeWords,
  type PreviewCard,
  type SpeechRecognitionLike,
  type StreamWord,
} from "../lib/speechStream";
import { VoiceWordStream, type StreamPhase } from "./VoiceWordStream";

interface VoiceCaptureProps {
  onCapture: (transcript: string) => Promise<void>;
  simulateTranscripts: string[];
  isRouting: boolean;
  demoMode: boolean;
  existingProjects?: string[];
  userProfile?: LifeProfile;
}

const ORB_EQ_BARS = [
  { id: 0, base: 10, max: 24, mul: 1.0 },
  { id: 1, base: 14, max: 38, mul: 1.15 },
  { id: 2, base: 18, max: 46, mul: 1.25 },
  { id: 3, base: 14, max: 36, mul: 1.1 },
  { id: 4, base: 10, max: 26, mul: 0.95 },
];

export function VoiceCapture({
  onCapture,
  simulateTranscripts,
  isRouting,
  demoMode,
  existingProjects = [],
  userProfile,
}: VoiceCaptureProps) {
  const prefersReducedMotion = useReducedMotion();
  const [transcript, setTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [speechActive, setSpeechActive] = useState(false);
  const [wordPulseTick, setWordPulseTick] = useState(0);
  const [phase, setPhase] = useState<StreamPhase>("idle");
  const [streamWords, setStreamWords] = useState<StreamWord[]>([]);
  const [previewCards, setPreviewCards] = useState<PreviewCard[]>([]);
  const [micNote, setMicNote] = useState("");
  const [simIndex, setSimIndex] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const latestFinalRef = useRef("");
  const latestInterimRef = useRef("");
  const manualStopRef = useRef(false);
  const cancelledRef = useRef(false);
  const submittedRef = useRef(false);
  const lastPreviewAtRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const isMountedRef = useRef(true);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  const scheduleTimeout = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      if (isMountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  };

  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      scheduleTimeout(resolve, ms);
    });

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearTimers();
      try {
        recognitionRef.current?.abort?.();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const resetStreamState = () => {
    setPhase("idle");
    setStreamWords([]);
    setPreviewCards([]);
    setTranscript("");
    setMicNote("");
    setSpeechActive(false);
    latestFinalRef.current = "";
    latestInterimRef.current = "";
    submittedRef.current = false;
  };

  const runAbsorbAndCapture = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || submittedRef.current) return;
    submittedRef.current = true;
    clearTimers();

    const finalWords = tokenizeWords(clean, "");
    const cards = buildStreamPreviewCards(clean, existingProjects, userProfile);

    setStreamWords(finalWords);
    setPreviewCards(cards);
    setPhase("absorbing");
    setMicNote("");

    // Fire capture immediately in parallel so DB/UI never waits on the animation
    const capturePromise = onCapture(clean).catch(() => undefined);
    const absorbDurationMs = prefersReducedMotion
      ? 160
      : Math.min(920, 480 + finalWords.length * 22);

    await Promise.all([capturePromise, wait(absorbDurationMs)]);
    if (!isMountedRef.current) return;

    setPhase("dissolving");
    await wait(prefersReducedMotion ? 100 : 260);
    if (!isMountedRef.current) return;

    resetStreamState();
  };

  const commitListening = () => {
    manualStopRef.current = true;
    const captured = [latestFinalRef.current, latestInterimRef.current]
      .filter(Boolean)
      .join(" ")
      .trim();
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    setIsListening(false);
    setSpeechActive(false);

    if (captured && !submittedRef.current) {
      void runAbsorbAndCapture(captured);
    } else if (!captured) {
      resetStreamState();
    }
  };

  const cancelListening = () => {
    clearTimers();
    cancelledRef.current = true;
    manualStopRef.current = true;
    try {
      if (recognitionRef.current?.abort) recognitionRef.current.abort();
      else recognitionRef.current?.stop();
    } catch {
      // Ignore abort errors
    }
    setIsListening(false);
    resetStreamState();
  };

  const toggleMic = () => {
    if (isListening) {
      commitListening();
      return;
    }
    if (phase === "absorbing" || phase === "dissolving" || isRouting) return;

    const win = window as Window & {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicNote("Voice unavailable here — type below or try a sample.");
      return;
    }

    try {
      clearTimers();
      latestFinalRef.current = "";
      latestInterimRef.current = "";
      manualStopRef.current = false;
      cancelledRef.current = false;
      submittedRef.current = false;
      lastPreviewAtRef.current = 0;

      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.lang = "en-US";

      rec.onaudiostart = () => {
        if (isMountedRef.current) setSpeechActive(true);
      };
      rec.onsoundstart = () => {
        if (isMountedRef.current) setSpeechActive(true);
      };
      rec.onspeechstart = () => {
        if (isMountedRef.current) setSpeechActive(true);
      };

      rec.onresult = (event) => {
        const { finalText, interimText, fullText } = extractSpeechSegments(event.results);
        latestFinalRef.current = finalText;
        latestInterimRef.current = interimText;

        const words = tokenizeWords(finalText, interimText);
        setStreamWords(words);
        setSpeechActive(true);
        setWordPulseTick((t) => t + 1);

        const now = performance.now();
        if (words.length >= 2 && now - lastPreviewAtRef.current >= 100) {
          lastPreviewAtRef.current = now;
          setPreviewCards(buildStreamPreviewCards(fullText, existingProjects, userProfile));
        }
      };

      rec.onerror = () => {
        setIsListening(false);
        setSpeechActive(false);
        if (!submittedRef.current && !cancelledRef.current) {
          setPhase("idle");
          setMicNote("Mic blocked — type below or tap Simulate.");
        }
      };

      rec.onend = () => {
        setIsListening(false);
        setSpeechActive(false);
        if (cancelledRef.current || submittedRef.current) return;
        const captured = [latestFinalRef.current, latestInterimRef.current]
          .filter(Boolean)
          .join(" ")
          .trim();
        if (captured) {
          void runAbsorbAndCapture(captured);
        } else {
          setPhase("idle");
          setMicNote("");
        }
      };

      recognitionRef.current = rec;
      setStreamWords([]);
      setPreviewCards([]);
      setTranscript("");
      setPhase("streaming");
      setSpeechActive(false);
      setIsListening(true);
      setMicNote("Listening… tap orb or Done when finished");
      rec.start();
    } catch {
      setIsListening(false);
      setSpeechActive(false);
      setPhase("idle");
      setMicNote("Unable to start mic.");
    }
  };

  const handleSubmit = async () => {
    const trimmed = transcript.trim();
    if (!trimmed || isRouting || phase === "absorbing" || phase === "dissolving") return;
    if (isListening) {
      commitListening();
      return;
    }
    submittedRef.current = false;
    await runAbsorbAndCapture(trimmed);
  };

  const handleSimulate = () => {
    if (
      isRouting ||
      phase === "absorbing" ||
      phase === "dissolving" ||
      simulateTranscripts.length === 0
    ) {
      return;
    }
    clearTimers();
    if (isListening) {
      cancelledRef.current = true;
      try {
        recognitionRef.current?.abort?.();
      } catch {
        // Ignore
      }
      setIsListening(false);
    }

    const sample = simulateTranscripts[simIndex % simulateTranscripts.length];
    setSimIndex((i) => i + 1);

    const sampleWords = sample.trim().split(/\s+/).filter(Boolean);
    if (sampleWords.length === 0) return;

    submittedRef.current = false;
    cancelledRef.current = false;
    latestFinalRef.current = "";
    latestInterimRef.current = "";

    setPhase("streaming");
    setStreamWords([]);
    setPreviewCards([]);
    setTranscript("");
    setMicNote("Streaming voice…");

    // Stream words at a fluid, readable cadence (~820ms total) so pills materialize live
    const interval = Math.max(
      32,
      Math.min(62, Math.floor(820 / Math.max(1, sampleWords.length)))
    );

    sampleWords.forEach((_, idx) => {
      const count = idx + 1;
      scheduleTimeout(() => {
        const finalCount = Math.max(0, count - 2);
        const finalPart = sampleWords.slice(0, finalCount).join(" ");
        const interimPart = sampleWords.slice(finalCount, count).join(" ");
        const fullSoFar = sampleWords.slice(0, count).join(" ");

        latestFinalRef.current = finalPart;
        latestInterimRef.current = interimPart;
        setStreamWords(tokenizeWords(finalPart, interimPart));
        setSpeechActive(true);
        setWordPulseTick((t) => t + 1);

        if (count === 2 || count % 4 === 0 || count === sampleWords.length) {
          setPreviewCards(buildStreamPreviewCards(fullSoFar, existingProjects, userProfile));
        }

        if (count === sampleWords.length) {
          void runAbsorbAndCapture(sample);
        }
      }, idx * interval);
    });
  };

  const handleAudioUpload = (file: File | undefined) => {
    if (!file) return;
    const cleanName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
    const simulated = demoMode
      ? `Audio memo (${cleanName}): capture key takeaways, create follow-up tasks for next week, and sync to local Markdown vault.`
      : `Uploaded audio file: ${file.name}. Configure Whisper or Gemini audio transcription to decode live audio.`;
    setTranscript(simulated);
    setMicNote(`Attached ${file.name}`);
  };

  const isBusyAnimating = phase === "absorbing" || phase === "dissolving";

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ opacity: { duration: 0.25 }, y: { type: "spring", stiffness: 280, damping: 26 } }}
      className="mx-auto flex max-w-2xl flex-col items-center pt-10 pb-6 sm:pt-14 sm:pb-8"
    >
      {/* Centered Giant Tactile Mic Orb with Concentric Breathing Halos */}
      <div className="relative flex h-48 w-48 items-center justify-center">
        {/* Outer soft halo */}
        <motion.span
          aria-hidden="true"
          animate={
            isListening
              ? { scale: [1, 1.38, 1], opacity: [0.35, 0.08, 0.35] }
              : isRouting || isBusyAnimating
                ? { scale: [1, 1.22, 1], opacity: [0.32, 0.14, 0.32] }
                : { scale: [1, 1.14, 1], opacity: [0.16, 0.06, 0.16] }
          }
          transition={{ duration: isListening ? 1.3 : 3.2, repeat: Infinity, ease: "easeInOut" }}
          className={`absolute h-36 w-36 rounded-full ${
            isListening ? "bg-apple-red" : "bg-apple-blue"
          }`}
        />
        {/* Inner crisp halo */}
        <motion.span
          aria-hidden="true"
          animate={
            isListening
              ? { scale: [1, 1.22, 1], opacity: [0.42, 0.16, 0.42] }
              : { scale: [1, 1.07, 1], opacity: [0.14, 0.06, 0.14] }
          }
          transition={{
            duration: isListening ? 1.1 : 2.6,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 0.2,
          }}
          className={`absolute h-32 w-32 rounded-full ${
            isListening ? "bg-apple-red" : "bg-apple-blue"
          }`}
        />

        {/* Sculpted Center Mic Button */}
        <motion.button
          type="button"
          onClick={toggleMic}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.92 }}
          transition={{ type: "spring", stiffness: 420, damping: 20 }}
          aria-label={isListening ? "Stop voice recording" : "Tap to speak"}
          className={`relative z-10 flex h-28 w-28 items-center justify-center rounded-full text-white shadow-[0_18px_40px_-10px_rgba(0,113,227,0.45)] transition-colors ${
            isListening
              ? "bg-apple-red shadow-[0_18px_40px_-10px_rgba(255,59,48,0.5)]"
              : "bg-gradient-to-b from-[#1A88FF] to-[#0071E3] hover:from-[#2992FF] hover:to-[#0077ED]"
          }`}
        >
          {isListening ? (
            <div className="flex h-12 items-center justify-center gap-1.5" aria-hidden="true">
              {ORB_EQ_BARS.map((bar) => {
                const cadenceBoost = speechActive
                  ? ((wordPulseTick + bar.id) % 3) * 0.18 + 0.85
                  : 0.45;
                const peakH = Math.min(48, Math.round(bar.max * cadenceBoost));
                return (
                  <motion.span
                    key={bar.id}
                    animate={
                      prefersReducedMotion
                        ? { height: bar.base }
                        : { height: [bar.base, peakH, bar.base] }
                    }
                    transition={{
                      duration: speechActive ? 0.38 : 0.9,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: bar.id * 0.06,
                    }}
                    className="w-1.5 rounded-full bg-white"
                  />
                );
              })}
            </div>
          ) : isRouting || isBusyAnimating ? (
            <Loader2 className="h-10 w-10 animate-spin" strokeWidth={2.2} />
          ) : (
            <Mic className="h-11 w-11" strokeWidth={2} />
          )}
        </motion.button>
      </div>

      {/* Tiny calm status label */}
      <AnimatePresence mode="wait">
        <motion.p
          key={
            phase === "absorbing"
              ? "absorbing"
              : phase === "dissolving"
                ? "dissolving"
                : isRouting
                  ? "routing"
                  : isListening
                    ? "listening"
                    : micNote || "idle"
          }
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18 }}
          className="mt-1 h-5 text-[13px] font-medium text-ink-secondary"
          role="status"
        >
          {phase === "absorbing"
            ? "Shaping into cards…"
            : phase === "dissolving"
              ? "Added to inbox"
              : isRouting
                ? "Organizing your thought…"
                : isListening
                  ? "Listening…"
                  : micNote || "Tap to speak"}
        </motion.p>
      </AnimatePresence>

      {/* Live Kinetic Word Stream & Preview Card Pills */}
      <VoiceWordStream
        phase={phase}
        words={streamWords}
        previewCards={previewCards}
        isRouting={isRouting}
        speechActive={speechActive}
        theme="light"
        onCommitNow={isListening ? commitListening : undefined}
        onCancel={isListening ? cancelListening : undefined}
      />

      {/* Compact Single-Line Pill Input */}
      <div className="mt-5 flex w-full max-w-md items-center gap-2 rounded-full border border-black/[0.06] bg-white py-1.5 pl-4 pr-1.5 shadow-apple-sm focus-within:ring-2 focus-within:ring-apple-blue/20 transition">
        <input
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void handleSubmit();
            }
          }}
          placeholder={
            phase === "absorbing" || phase === "dissolving"
              ? "Shaping into cards…"
              : isListening || phase === "streaming"
                ? "Speaking live above…"
                : "Or type a thought…"
          }
          disabled={isBusyAnimating}
          className="min-w-0 flex-1 bg-transparent text-[14px] text-ink-primary placeholder:text-ink-tertiary focus:outline-none disabled:opacity-60"
        />
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => void handleSubmit()}
          disabled={!transcript.trim() || isRouting || isBusyAnimating}
          aria-label="Send thought"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-apple-blue text-white hover:bg-apple-blueHover disabled:bg-subtle disabled:text-ink-tertiary transition"
        >
          <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
        </motion.button>
      </div>

      {/* Quiet Secondary Pills */}
      <div className="mt-3 flex items-center justify-center gap-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={handleSimulate}
          disabled={isRouting || isBusyAnimating}
          data-testid="simulate-voice-btn"
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-ink-primary border border-black/[0.06] shadow-[0_1px_4px_rgba(0,0,0,0.03)] hover:bg-subtle disabled:opacity-50 transition"
        >
          <Sparkles className="h-3.5 w-3.5 text-apple-blue" />
          Simulate Voice Input
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-black/[0.07] hover:text-ink-primary transition"
        >
          <Paperclip className="h-3.5 w-3.5" />
          Audio
        </motion.button>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => handleAudioUpload(e.target.files?.[0])}
        />
      </div>
    </motion.section>
  );
}
