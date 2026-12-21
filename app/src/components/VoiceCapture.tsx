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
      setMicNote("Voice dictation is unavailable in this browser. Type below or try a sample.");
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
        setMicNote("Microphone access was blocked. Type below or try a sample capture.");
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
      setMicNote("Listening… tap the stop button when you're finished.");
    } catch {
      setIsListening(false);
      setMicNote("Unable to start microphone. Type below or try a sample capture.");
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
    setMicNote("Sample voice note routed.");
  };

  const handleAudioUpload = (file: File | undefined) => {
    if (!file) return;
    const cleanName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
    const simulated = demoMode
      ? `Audio memo (${cleanName}): capture key takeaways, create follow-up tasks for next week, and sync to local Markdown vault.`
      : `Uploaded audio file: ${file.name}. Configure server-side Whisper or Gemini audio transcription to decode live audio.`;
    setTranscript(simulated);
    setMicNote(`Attached ${file.name}`);
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto max-w-3xl pt-8 pb-2 sm:pt-12"
    >
      {/* Centered Apple-style Hero */}
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-semibold tracking-[-0.035em] text-ink-primary sm:text-[52px] sm:leading-[1.06]">
          Speak a thought.
          <br />
          <span className="text-ink-secondary">Watch it take shape.</span>
        </h1>
        <p className="mx-auto mt-3.5 max-w-xl text-[15px] leading-relaxed text-ink-secondary sm:text-[17px]">
          Zero-friction voice capture automatically structured into ideas, tasks, notes, and charts — private and local-first.
        </p>
      </div>

      {/* Floating White Capture Surface */}
      <div className="rounded-[28px] border border-black/[0.06] bg-surface p-4 shadow-apple-md sm:p-5">
        <div className="flex items-start gap-3.5">
          <motion.button
            type="button"
            onClick={toggleMic}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.94 }}
            transition={{ type: "spring", stiffness: 420, damping: 24 }}
            aria-label={isListening ? "Stop voice recording" : "Start voice recording"}
            className={`mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white transition-colors ${
              isListening
                ? "mic-pulse bg-apple-red"
                : "bg-ink-primary hover:bg-ink-body"
            }`}
          >
            {isListening ? (
              <Square className="h-4 w-4 fill-current" />
            ) : (
              <Mic className="h-5 w-5" strokeWidth={2} />
            )}
          </motion.button>

          <div className="min-w-0 flex-1">
            <textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              rows={2}
              placeholder="Tap the mic to speak, or type a note, reminder, or chart idea…"
              className="w-full resize-none bg-transparent py-2 text-[16px] leading-relaxed text-ink-primary placeholder:text-ink-tertiary focus:outline-none"
            />
          </div>
        </div>

        <AnimatePresence mode="wait">
          {micNote && (
            <motion.p
              key={micNote}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="mt-1 pl-[62px] text-xs font-medium text-ink-secondary"
              role="status"
            >
              {micNote}
            </motion.p>
          )}
        </AnimatePresence>

        {/* Quiet Bottom Bar */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.05] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleSimulate}
              disabled={isRouting}
              data-testid="simulate-voice-btn"
              className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3.5 py-1.5 text-xs font-medium text-ink-primary hover:bg-black/[0.07] disabled:opacity-50 transition"
            >
              <Sparkles className="h-3.5 w-3.5 text-apple-blue" strokeWidth={2} />
              Simulate Voice Input
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-black/[0.07] hover:text-ink-primary transition"
            >
              <Paperclip className="h-3.5 w-3.5" strokeWidth={2} />
              Attach Audio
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
            whileTap={{ scale: 0.94 }}
            onClick={() => void handleSubmit()}
            disabled={!transcript.trim() || isRouting}
            className="inline-flex items-center gap-1.5 rounded-full bg-apple-blue px-4 py-1.5 text-xs font-medium text-white hover:bg-apple-blueHover disabled:bg-black/10 disabled:text-ink-tertiary transition"
          >
            {isRouting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Routing…
              </>
            ) : (
              <>
                Route
                <ArrowUp className="h-3.5 w-3.5" strokeWidth={2.5} />
              </>
            )}
          </motion.button>
        </div>
      </div>
    </motion.section>
  );
}
