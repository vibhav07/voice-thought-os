import { useRef, useState } from "react";
import { Mic, MicOff, Send, Sparkles, Upload, Loader2 } from "lucide-react";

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
      setMicNote("Web Speech API unavailable in this browser — type or click Simulate Voice Input.");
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
        setMicNote("Microphone permission denied or unavailable. Try text input or Simulate.");
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
      setMicNote("Listening… speak naturally and tap Stop when done.");
    } catch {
      setIsListening(false);
      setMicNote("Could not start microphone. Use text input or Simulate Voice Input.");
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
    setMicNote("Simulated voice utterance routed via Demo Mode.");
  };

  const handleAudioUpload = (file: File | undefined) => {
    if (!file) return;
    const cleanName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
    const simulated = demoMode
      ? `Audio memo (${cleanName}): capture key takeaways, create follow-up tasks for next week, and sync to local Markdown vault.`
      : `Uploaded audio file: ${file.name}. Configure server-side Whisper or Gemini audio transcription to decode live audio.`;
    setTranscript(simulated);
    setMicNote(`Loaded audio file: ${file.name}`);
  };

  return (
    <section className="rounded-2xl border border-charcoal-700 bg-charcoal-900/95 p-4 sm:p-5 shadow-xl shadow-black/30">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={toggleMic}
          aria-label={isListening ? "Stop voice recording" : "Start voice recording"}
          className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
            isListening
              ? "pulse-ring border-volt-400 bg-volt-500 text-charcoal-950"
              : "border-volt-500/80 bg-charcoal-850 text-volt-400 hover:bg-volt-500 hover:text-charcoal-950"
          }`}
        >
          {isListening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
        </button>

        <div className="flex-1 min-w-0">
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
            placeholder="Tap the mic and speak naturally, or type a messy thought / chart request / reminder..."
            className="w-full resize-none rounded-xl border border-charcoal-700 bg-charcoal-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-volt-500 focus:outline-none"
          />
          {micNote && (
            <p className="mt-1.5 text-xs text-volt-400/90" role="status">
              {micNote}
            </p>
          )}
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSimulate}
            disabled={isRouting}
            data-testid="simulate-voice-btn"
            className="inline-flex items-center gap-1.5 rounded-lg border border-volt-500/40 bg-volt-500/10 px-3 py-1.5 text-xs font-semibold text-volt-400 hover:bg-volt-500/20 disabled:opacity-50 transition"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Simulate Voice Input
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-charcoal-700 bg-charcoal-850 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white transition"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Audio
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => handleAudioUpload(e.target.files?.[0])}
          />
        </div>

        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={!transcript.trim() || isRouting}
          className="inline-flex items-center gap-1.5 rounded-lg bg-volt-500 px-4 py-1.5 text-xs font-bold text-charcoal-950 hover:bg-volt-400 disabled:opacity-40 transition"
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
        </button>
      </div>
    </section>
  );
}
