import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, Square, ArrowUp, Sparkles, Paperclip, Loader2 } from "lucide-react";

interface VoiceCaptureProps {
  onCapture: (transcript: string) => Promise<void>;
  simulateTranscripts: string[];
  isRouting: boolean;
  demoMode: boolean;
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

export function VoiceCapture({
  onCapture,
  simulateTranscripts,
  isRouting,
  demoMode,
}: VoiceCaptureProps) {
  const [transcript, setTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [micNote, setMicNote] = useState("");
  const [simIndex, setSimIndex] = useState(0);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const toggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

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
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";
      rec.onresult = (event) => {
        let full = "";
        for (let i = 0; i < event.results.length; i++) {
          full += event.results[i][0].transcript + " ";
        }
        setTranscript(full.trim());
      };
      rec.onerror = () => {
        setIsListening(false);
        setMicNote("Mic blocked — type below or tap Simulate.");
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
      setMicNote("Listening… tap again when done");
    } catch {
      setIsListening(false);
      setMicNote("Unable to start mic.");
    }
  };

  const handleSubmit = async () => {
    const trimmed = transcript.trim();
    if (!trimmed || isRouting) return;
    await onCapture(trimmed);
    setTranscript("");
    setMicNote("");
  };

  const handleSimulate = async () => {
    if (isRouting || simulateTranscripts.length === 0) return;
    const sample = simulateTranscripts[simIndex % simulateTranscripts.length];
    setSimIndex((i) => i + 1);
    setTranscript(sample);
    await onCapture(sample);
    setTranscript("");
    setMicNote("");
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

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ opacity: { duration: 0.25 }, y: { type: "spring", stiffness: 280, damping: 26 } }}
      className="mx-auto flex max-w-md flex-col items-center pt-10 pb-6 sm:pt-14 sm:pb-8"
    >
      {/* Centered Giant Tactile Mic Orb with Concentric Breathing Halos */}
      <div className="relative flex h-48 w-48 items-center justify-center">
        {/* Outer soft halo */}
        <motion.span
          aria-hidden="true"
          animate={
            isListening
              ? { scale: [1, 1.38, 1], opacity: [0.35, 0.08, 0.35] }
              : isRouting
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
          {isRouting ? (
            <Loader2 className="h-10 w-10 animate-spin" strokeWidth={2.2} />
          ) : isListening ? (
            <Square className="h-8 w-8 fill-current" />
          ) : (
            <Mic className="h-11 w-11" strokeWidth={2} />
          )}
        </motion.button>
      </div>

      {/* Tiny calm status label */}
      <AnimatePresence mode="wait">
        <motion.p
          key={isRouting ? "routing" : isListening ? "listening" : micNote || "idle"}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18 }}
          className="mt-1 h-5 text-[13px] font-medium text-ink-secondary"
          role="status"
        >
          {isRouting
            ? "Organizing your thought…"
            : isListening
              ? "Listening…"
              : micNote || "Tap to speak"}
        </motion.p>
      </AnimatePresence>

      {/* Compact Single-Line Pill Input */}
      <div className="mt-5 flex w-full items-center gap-2 rounded-full border border-black/[0.06] bg-white py-1.5 pl-4 pr-1.5 shadow-apple-sm focus-within:ring-2 focus-within:ring-apple-blue/20 transition">
        <input
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void handleSubmit();
            }
          }}
          placeholder="Or type a thought…"
          className="min-w-0 flex-1 bg-transparent text-[14px] text-ink-primary placeholder:text-ink-tertiary focus:outline-none"
        />
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => void handleSubmit()}
          disabled={!transcript.trim() || isRouting}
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
          disabled={isRouting}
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
