import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, Square, X, Sparkles, Volume2 } from "lucide-react";
import type { Thought } from "../types";

interface DriveModeProps {
  open: boolean;
  simulateTranscripts: string[];
  onCapture: (transcript: string) => Promise<Thought[]>;
  onClose: () => void;
}

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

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
}: DriveModeProps) {
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState("Tap anywhere to speak");
  const [lastReply, setLastReply] = useState("");
  const [simIdx, setSimIdx] = useState(0);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef("");

  const finalize = async (text: string) => {
    const clean = text.trim();
    if (!clean) {
      setStatus("Didn’t catch that. Tap to try again.");
      return;
    }
    setStatus("Organizing…");
    const saved = await onCapture(clean);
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
      recRef.current?.stop();
      setListening(false);
      void finalize(transcriptRef.current);
      transcriptRef.current = "";
      return;
    }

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
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";
      transcriptRef.current = "";
      rec.onresult = (event) => {
        let full = "";
        for (let i = 0; i < event.results.length; i++) {
          full += event.results[i][0].transcript + " ";
        }
        transcriptRef.current = full.trim();
        setStatus(full.trim() || "Listening…");
      };
      rec.onerror = () => {
        setListening(false);
        setStatus("Mic blocked — tap Simulate Drive Note below.");
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      rec.start();
      setListening(true);
      setStatus("Listening… tap again when done.");
    } catch {
      setListening(false);
      setStatus("Could not start mic.");
    }
  };

  const simulateDrive = async () => {
    const sample = simulateTranscripts[simIdx % simulateTranscripts.length];
    setSimIdx((i) => i + 1);
    setStatus(`“${sample}”`);
    await finalize(sample);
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
                recRef.current?.stop();
                setListening(false);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-medium text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
              Exit
            </button>
          </div>

          {/* Giant Tap-Anywhere Mic */}
          <div className="flex flex-col items-center text-center">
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

            <p className="mt-8 max-w-md text-2xl font-semibold leading-snug tracking-[-0.02em] text-white">
              {status}
            </p>
            {lastReply && (
              <p className="mt-3 max-w-md text-sm text-apple-green">{lastReply}</p>
            )}
          </div>

          {/* Bottom Simulate Action */}
          <button
            type="button"
            onClick={() => void simulateDrive()}
            className="inline-flex items-center gap-2 rounded-full bg-white/12 px-5 py-2.5 text-xs font-medium text-white hover:bg-white/20 transition"
          >
            <Sparkles className="h-3.5 w-3.5 text-apple-blue" />
            Simulate Drive Note
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
