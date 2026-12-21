import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Upload, Send, Loader2 } from "lucide-react";
import { AnimatedGuitarStrings, BasketballMicGraphic } from "./CourtGuitarArt";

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
  const [isFocused, setIsFocused] = useState(false);
  const [micNote, setMicNote] = useState("");
  const [simIndex, setSimIndex] = useState(0);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stringsExcited = isListening || isRouting || isFocused || transcript.trim().length > 0;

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
      setMicNote("Web Speech API unavailable here — type a play or hit Call Play (Simulate).");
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
        setMicNote("Mic permission denied. Type your riff or simulate a voice capture.");
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
      setMicNote("On air — speak naturally. Strings are hot, tap again to cut.");
    } catch {
      setIsListening(false);
      setMicNote("Could not open mic. Use text input or Simulate Voice Input.");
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
    setMicNote("Simulated voice play routed through the live engine.");
  };

  const handleAudioUpload = (file: File | undefined) => {
    if (!file) return;
    const cleanName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
    const simulated = demoMode
      ? `Audio memo (${cleanName}): capture key takeaways, create follow-up tasks for next week, and sync to local Markdown vault.`
      : `Uploaded audio file: ${file.name}. Configure server-side Whisper or Gemini audio transcription to decode live audio.`;
    setTranscript(simulated);
    setMicNote(`Loaded track: ${file.name}`);
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 200, damping: 24 }}
      className="relative overflow-hidden rounded-3xl border border-arena-700/90 bg-arena-900/90 p-5 sm:p-6 shadow-arena hardwood-panel fret-edge"
    >
      {/* Animated 6-string guitar background */}
      <AnimatedGuitarStrings excited={stringsExcited} />

      <div className="relative z-10">
        {/* Top studio/court status line */}
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2 w-2 rounded-full transition ${
                isListening
                  ? "bg-court-400 shadow-[0_0_10px_#FB923C]"
                  : isRouting
                    ? "bg-brass-400 shadow-[0_0_10px_#F5C451]"
                    : "bg-turf-500/80"
              }`}
            />
            <span className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-brass-300">
              {isListening
                ? "Live Session — Recording"
                : isRouting
                  ? "Routing Play…"
                  : "Capture Stage • Court & Studio Ready"}
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-chalk-400">
            ⌘+Enter to Drop Riff
          </span>
        </div>

        {/* Main capture row */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <motion.button
            type="button"
            onClick={toggleMic}
            whileHover={{ scale: 1.07, rotate: isListening ? 0 : -6 }}
            whileTap={{ scale: 0.93 }}
            transition={{ type: "spring", stiffness: 420, damping: 18 }}
            aria-label={isListening ? "Stop voice recording" : "Start voice recording"}
            className={`relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
              isListening
                ? "pulse-court border-brass-400 bg-court-600/30"
                : "border-brass-500/60 bg-arena-950/90 hover:border-court-400"
            }`}
          >
            <BasketballMicGraphic active={isListening} routing={isRouting} />
          </motion.button>

          <div className="min-w-0 flex-1">
            <textarea
              value={transcript}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              onChange={(e) => setTranscript(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              rows={2}
              placeholder="Call a play, hum a riff, or speak a messy thought — e.g. 'Plot a bar chart of shooting % across 4 quarters…'"
              className="w-full resize-none rounded-2xl border border-arena-700 bg-arena-950/85 px-4 py-3 text-sm text-chalk-100 placeholder:text-chalk-400/65 backdrop-blur focus:border-court-400 focus:outline-none focus:ring-2 focus:ring-court-500/20 transition"
            />
            <AnimatePresence mode="wait">
              {micNote && (
                <motion.p
                  key={micNote}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="mt-1.5 font-mono text-[11px] text-brass-300"
                  role="status"
                >
                  {micNote}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Action controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              whileHover={{ scale: 1.03, y: -1 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleSimulate}
              disabled={isRouting}
              data-testid="simulate-voice-btn"
              className="inline-flex items-center gap-1.5 rounded-xl border border-brass-400/45 bg-brass-500/12 px-3.5 py-2 text-xs font-bold tracking-wide text-brass-300 shadow-amp hover:border-brass-400 hover:bg-brass-500/20 disabled:opacity-50 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Simulate Voice Input
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.03, y: -1 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-arena-700 bg-arena-850/90 px-3.5 py-2 text-xs font-semibold text-chalk-200 hover:border-court-400/60 hover:text-chalk-50 transition"
            >
              <Upload className="h-3.5 w-3.5" />
              Load Audio Track
            </motion.button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => handleAudioUpload(e.target.files?.[0])}
            />
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => void handleSubmit()}
            disabled={!transcript.trim() || isRouting}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-court-500 via-court-400 to-brass-400 px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-arena-950 shadow-leather hover:brightness-110 disabled:opacity-40 disabled:shadow-none transition"
          >
            {isRouting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Routing…
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                Route Thought
              </>
            )}
          </motion.button>
        </div>
      </div>
    </motion.section>
  );
}
