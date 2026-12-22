import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Mic, Square, X, Sparkles, Volume2 } from "lucide-react";
import type { LifeProfile, Thought } from "../types";
import {
  buildStreamPreviewCards,
  extractSpeechSegments,
  tokenizeWords,
  type PreviewCard,
  type SpeechRecognitionLike,
  type StreamWord,
} from "../lib/speechStream";
import { VoiceWordStream, type StreamPhase } from "./VoiceWordStream";

interface DriveModeProps {
  open: boolean;
  simulateTranscripts: string[];
  onCapture: (transcript: string) => Promise<Thought[]>;
  onClose: () => void;
  existingProjects?: string[];
  userProfile?: LifeProfile;
}

function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.04;
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore TTS failures in headless browsers
  }
}

export function DriveMode({
  open,
  simulateTranscripts,
  onCapture,
  onClose,
  existingProjects = [],
  userProfile,
}: DriveModeProps) {
  const prefersReducedMotion = useReducedMotion();
  const [listening, setListening] = useState(false);
  const [speechActive, setSpeechActive] = useState(false);
  const [phase, setPhase] = useState<StreamPhase>("idle");
  const [streamWords, setStreamWords] = useState<StreamWord[]>([]);
  const [previewCards, setPreviewCards] = useState<PreviewCard[]>([]);
  const [isRouting, setIsRouting] = useState(false);
  const [status, setStatus] = useState("Tap anywhere to speak");
  const [lastReply, setLastReply] = useState("");
  const [simIdx, setSimIdx] = useState(0);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const latestFinalRef = useRef("");
  const latestInterimRef = useRef("");
  const submittedRef = useRef(false);
  const cancelledRef = useRef(false);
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
        recRef.current?.abort?.();
      } catch {
        // Ignore
      }
    };
  }, []);

  const resetStream = () => {
    setPhase("idle");
    setStreamWords([]);
    setPreviewCards([]);
    setSpeechActive(false);
    latestFinalRef.current = "";
    latestInterimRef.current = "";
    submittedRef.current = false;
  };

  const finalize = async (text: string) => {
    const clean = text.trim();
    if (!clean) {
      resetStream();
      setStatus("Didn’t catch that. Tap to try again.");
      return;
    }
    if (submittedRef.current) return;
    submittedRef.current = true;
    clearTimers();

    const finalWords = tokenizeWords(clean, "");
    const cards = buildStreamPreviewCards(clean, existingProjects, userProfile);
    setStreamWords(finalWords);
    setPreviewCards(cards);
    setPhase("absorbing");
    setIsRouting(true);
    setStatus("Shaping into cards…");

    const absorbDurationMs = prefersReducedMotion
      ? 160
      : Math.min(920, 480 + finalWords.length * 22);

    const capturePromise = onCapture(clean);
    const [saved] = await Promise.all([
      capturePromise.catch(() => [] as Thought[]),
      wait(absorbDurationMs),
    ]);
    if (!isMountedRef.current) return;

    setIsRouting(false);
    setPhase("dissolving");
    await wait(prefersReducedMotion ? 100 : 260);
    if (!isMountedRef.current) return;

    resetStream();

    if (saved.length > 1) {
      const uniqueProjects = new Set(saved.map((t) => t.project_name || t.project_tag)).size;
      const msg = `Split into ${saved.length} items across ${uniqueProjects} project${uniqueProjects === 1 ? "" : "s"}.`;
      setLastReply(msg);
      setStatus("Captured. Tap for another.");
      speak(msg);
    } else if (saved.length === 1) {
      const first = saved[0];
      const domainLabel = first.domain === "work" ? "Work" : "Personal";
      const sprintCount = first.micro_tasks?.length || 0;
      const msg = `Added to ${domainLabel}, ${first.project_name || first.project_tag}. ${sprintCount} dopamine cookie${sprintCount === 1 ? "" : "s"} ready.`;
      setLastReply(msg);
      setStatus("Captured. Tap for another.");
      speak(msg);
    } else {
      setStatus("Saved locally. Tap for another.");
    }
  };

  const toggle = () => {
    if (listening) {
      const captured = [latestFinalRef.current, latestInterimRef.current]
        .filter(Boolean)
        .join(" ")
        .trim();
      try {
        recRef.current?.stop();
      } catch {
        // Ignore
      }
      setListening(false);
      setSpeechActive(false);
      void finalize(captured);
      return;
    }

    if (phase === "absorbing" || phase === "dissolving" || isRouting) return;

    const win = window as Window & {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setStatus("Voice unavailable — tap Simulate Drive Note below.");
      return;
    }

    try {
      clearTimers();
      latestFinalRef.current = "";
      latestInterimRef.current = "";
      submittedRef.current = false;
      cancelledRef.current = false;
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
        if (words.length > 0) setStatus("Listening… tap again when done");

        const now = performance.now();
        if (words.length >= 2 && now - lastPreviewAtRef.current >= 100) {
          lastPreviewAtRef.current = now;
          setPreviewCards(buildStreamPreviewCards(fullText, existingProjects, userProfile));
        }
      };

      rec.onerror = () => {
        setListening(false);
        setSpeechActive(false);
        if (!submittedRef.current && !cancelledRef.current) {
          setPhase("idle");
          setStatus("Mic blocked — tap Simulate Drive Note below.");
        }
      };

      rec.onend = () => {
        setListening(false);
        setSpeechActive(false);
        if (cancelledRef.current || submittedRef.current) return;
        const captured = [latestFinalRef.current, latestInterimRef.current]
          .filter(Boolean)
          .join(" ")
          .trim();
        if (captured) {
          void finalize(captured);
        } else {
          setPhase("idle");
        }
      };

      recRef.current = rec;
      setStreamWords([]);
      setPreviewCards([]);
      setPhase("streaming");
      setSpeechActive(false);
      setListening(true);
      setStatus("Listening… tap again when done.");
      rec.start();
    } catch {
      setListening(false);
      setSpeechActive(false);
      setPhase("idle");
      setStatus("Could not start mic.");
    }
  };

  const simulateDrive = () => {
    if (
      phase === "absorbing" ||
      phase === "dissolving" ||
      isRouting ||
      simulateTranscripts.length === 0
    ) {
      return;
    }
    clearTimers();
    const sample = simulateTranscripts[simIdx % simulateTranscripts.length];
    setSimIdx((i) => i + 1);
    const sampleWords = sample.trim().split(/\s+/).filter(Boolean);
    if (sampleWords.length === 0) return;

    submittedRef.current = false;
    cancelledRef.current = false;
    setPhase("streaming");
    setStreamWords([]);
    setPreviewCards([]);
    setStatus("Streaming…");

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

        if (count === 2 || count % 4 === 0 || count === sampleWords.length) {
          setPreviewCards(buildStreamPreviewCards(fullSoFar, existingProjects, userProfile));
        }
        if (count === sampleWords.length) {
          void finalize(sample);
        }
      }, idx * interval);
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-black px-6 py-10 text-white"
        >
          {/* Top Bar */}
          <div className="flex w-full max-w-xl items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-white/60">
              <Volume2 className="h-4 w-4 text-apple-green" />
              Drive Mode · Hands-Free
            </div>
            <button
              type="button"
              onClick={() => {
                clearTimers();
                cancelledRef.current = true;
                try {
                  recRef.current?.abort?.();
                } catch {
                  // Ignore
                }
                setListening(false);
                resetStream();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-medium text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
              Exit
            </button>
          </div>

          {/* Giant Tap-Anywhere Mic + Dark OLED Word Stream */}
          <div className="flex w-full max-w-2xl flex-col items-center text-center">
            <motion.button
              type="button"
              onClick={toggle}
              whileTap={{ scale: 0.94 }}
              animate={listening ? { scale: [1, 1.05, 1] } : { scale: 1 }}
              transition={listening ? { duration: 1.4, repeat: Infinity } : { duration: 0.2 }}
              className={`flex h-44 w-44 items-center justify-center rounded-full transition-colors ${
                listening ? "bg-apple-red mic-pulse" : "bg-apple-blue hover:bg-apple-blueHover"
              }`}
              aria-label={listening ? "Stop recording" : "Start recording"}
            >
              {listening ? (
                <Square className="h-14 w-14 fill-current text-white" />
              ) : (
                <Mic className="h-16 w-16 text-white" strokeWidth={1.8} />
              )}
            </motion.button>

            <p className="mt-7 max-w-md text-xl font-semibold leading-snug tracking-[-0.02em] text-white">
              {status}
            </p>

            <div className="mt-2 w-full">
              <VoiceWordStream
                phase={phase}
                words={streamWords}
                previewCards={previewCards}
                isRouting={isRouting}
                speechActive={speechActive}
                theme="dark"
              />
            </div>

            {lastReply && phase === "idle" && (
              <p className="mt-3 max-w-md text-sm text-apple-green">{lastReply}</p>
            )}
          </div>

          {/* Bottom Simulate Action */}
          <button
            type="button"
            onClick={simulateDrive}
            disabled={phase === "absorbing" || phase === "dissolving" || isRouting}
            className="inline-flex items-center gap-2 rounded-full bg-white/12 px-5 py-2.5 text-xs font-medium text-white hover:bg-white/20 disabled:opacity-50 transition"
          >
            <Sparkles className="h-3.5 w-3.5 text-apple-blue" />
            Simulate Drive Note
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
