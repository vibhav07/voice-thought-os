import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, Square, ArrowUp, ArrowRight, Check, Sparkles, Heart } from "lucide-react";
import type { LifeProfile, Thought, UserPreferences } from "../types";

interface OnboardingFlowProps {
  displayName: string;
  initialPrefs: UserPreferences;
  onCaptureInitialThought: (text: string) => Promise<Thought[]>;
  onComplete: (nextPrefs: UserPreferences, bonusHp: number) => Promise<void>;
}

const ONBOARD_QUESTIONS: {
  id: keyof LifeProfile;
  label: string;
  question: string;
  options: string[];
}[] = [
  {
    id: "primary_role",
    label: "Work Focus",
    question: "What takes up most of your weekday?",
    options: ["Product / Strategy", "Engineering / Building", "Design / Creative", "Founding / Ops"],
  },
  {
    id: "personal_focus",
    label: "Personal Goal",
    question: "What personal goal matters most right now?",
    options: ["Visa & Travel Admin", "Health & Fitness", "Reading & Learning", "Side Project"],
  },
  {
    id: "peak_energy_window",
    label: "Peak Energy",
    question: "When is your mind sharpest?",
    options: ["Morning (06:00–09:30)", "Late morning (09:30–12:30)", "Afternoon (14:00–17:30)", "Night (21:00–00:30)"],
  },
];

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

export function OnboardingFlow({
  displayName,
  initialPrefs,
  onCaptureInitialThought,
  onComplete,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<"dump" | "questions" | "ready">("dump");
  const [qIdx, setQIdx] = useState(0);
  const [draftPrefs, setDraftPrefs] = useState<UserPreferences>(initialPrefs);
  const [input, setInput] = useState("");
  const [captured, setCaptured] = useState<Thought[]>([]);
  const [listening, setListening] = useState(false);
  const [routing, setRouting] = useState(false);
  const [customAns, setCustomAns] = useState("");
  const [selectedAns, setSelectedAns] = useState("");
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  const toggleMic = (target: "dump" | "question") => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as Window & {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;
    try {
      const rec = new SpeechRec();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = "en-US";
      rec.onresult = (event) => {
        let full = "";
        for (let i = 0; i < event.results.length; i++) {
          full += event.results[i][0].transcript + " ";
        }
        if (target === "dump") setInput(full.trim());
        else {
          setCustomAns(full.trim());
          setSelectedAns("");
        }
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
      recRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  const handleAddThought = async () => {
    const clean = input.trim();
    if (!clean || routing) return;
    setRouting(true);
    const saved = await onCaptureInitialThought(clean);
    if (saved.length > 0) setCaptured((prev) => [...saved, ...prev]);
    setInput("");
    setRouting(false);
  };

  const handleNextQuestion = () => {
    const q = ONBOARD_QUESTIONS[qIdx];
    const value = (customAns.trim() || selectedAns || String(draftPrefs.life_profile[q.id] || "")).trim();
    if (!value) return;
    setDraftPrefs((prev) => ({
      ...prev,
      life_profile: { ...prev.life_profile, [q.id]: value },
    }));
    setCustomAns("");
    setSelectedAns("");
    if (qIdx + 1 < ONBOARD_QUESTIONS.length) {
      setQIdx((n) => n + 1);
    } else {
      setStep("ready");
    }
  };

  const q = ONBOARD_QUESTIONS[qIdx];
  const answerReady = Boolean(customAns.trim() || selectedAns);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-5 py-10 text-ink-primary">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between text-xs text-ink-tertiary">
          <span className="font-semibold text-ink-primary">Welcome, {displayName}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-apple-red/[0.08] px-2.5 py-0.5 font-semibold text-[#D70015]">
            <Heart className="h-3 w-3 fill-current" />
            +100 HP setup bonus
          </span>
        </div>

        <AnimatePresence mode="wait">
          {step === "dump" && (
            <motion.div
              key="step-dump"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="apple-card rounded-[28px] p-6 text-center sm:p-7"
            >
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-apple-blue">
                Step 1 · Brain Dump
              </span>
              <h2 className="mt-2 text-2xl font-semibold tracking-[-0.025em] text-ink-primary">
                What’s on your mind?
              </h2>
              <p className="mt-1.5 text-sm text-ink-secondary">
                Speak or type a few pending tasks, ideas, or goals. We’ll sort them into projects automatically.
              </p>

              {/* Center Mic Orb */}
              <div className="my-6 flex justify-center">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => toggleMic("dump")}
                  className={`flex h-24 w-24 items-center justify-center rounded-full text-white shadow-[0_14px_32px_-8px_rgba(0,113,227,0.45)] transition-colors ${
                    listening ? "mic-pulse bg-apple-red" : "bg-apple-blue hover:bg-apple-blueHover"
                  }`}
                >
                  {listening ? (
                    <Square className="h-7 w-7 fill-current" />
                  ) : (
                    <Mic className="h-9 w-9" />
                  )}
                </motion.button>
              </div>

              <div className="flex items-center gap-2 rounded-full border border-black/[0.08] bg-subtle/60 py-1.5 pl-4 pr-1.5">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleAddThought();
                    }
                  }}
                  placeholder="e.g. Renew US visa, finish Q1 deck…"
                  className="min-w-0 flex-1 bg-transparent text-sm text-ink-primary placeholder:text-ink-tertiary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleAddThought()}
                  disabled={!input.trim() || routing}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-apple-blue text-white disabled:bg-black/10 disabled:text-ink-tertiary"
                >
                  <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
                </button>
              </div>

              {captured.length > 0 && (
                <div className="mt-4 space-y-1.5 text-left">
                  {captured.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-xl bg-subtle/80 px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-ink-primary">{t.title}</span>
                      <span
                        className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          t.domain === "work"
                            ? "bg-apple-blue/10 text-apple-blue"
                            : "bg-apple-purple/10 text-apple-purple"
                        }`}
                      >
                        {t.project_name}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setStep("questions")}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink-primary py-3 text-sm font-medium text-white hover:bg-ink-body transition"
              >
                {captured.length > 0 ? "Continue to Questions" : "Skip & Answer Questions"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>
          )}

          {step === "questions" && (
            <motion.div
              key={`step-q-${qIdx}`}
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              className="apple-card rounded-[28px] p-6 sm:p-7"
            >
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-apple-blue">
                {q.label} · {qIdx + 1} / {ONBOARD_QUESTIONS.length}
              </span>
              <h2 className="mt-2 text-2xl font-semibold tracking-[-0.025em] text-ink-primary">
                {q.question}
              </h2>

              <div className="mt-5 space-y-2">
                {q.options.map((opt) => {
                  const active = selectedAns === opt && !customAns.trim();
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setSelectedAns(opt);
                        setCustomAns("");
                      }}
                      className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm font-medium transition ${
                        active
                          ? "border-apple-blue bg-apple-blue/[0.08] text-apple-blue"
                          : "border-black/[0.06] bg-subtle/70 text-ink-primary hover:bg-subtle"
                      }`}
                    >
                      <span>{opt}</span>
                      {active && <Check className="h-4 w-4" />}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-full border border-black/[0.08] bg-white py-1.5 pl-3.5 pr-1.5">
                <input
                  value={customAns}
                  onChange={(e) => {
                    setCustomAns(e.target.value);
                    if (e.target.value.trim()) setSelectedAns("");
                  }}
                  placeholder="Or speak / type your own answer…"
                  className="min-w-0 flex-1 bg-transparent text-xs text-ink-primary placeholder:text-ink-tertiary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => toggleMic("question")}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white ${
                    listening ? "mic-pulse bg-apple-red" : "bg-ink-primary"
                  }`}
                >
                  {listening ? <Square className="h-3 w-3 fill-current" /> : <Mic className="h-3.5 w-3.5" />}
                </button>
              </div>

              <button
                type="button"
                onClick={handleNextQuestion}
                disabled={!answerReady}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-apple-blue py-3 text-sm font-medium text-white hover:bg-apple-blueHover disabled:bg-black/10 disabled:text-ink-tertiary transition"
              >
                {qIdx + 1 === ONBOARD_QUESTIONS.length ? "Finish Setup" : "Next"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>
          )}

          {step === "ready" && (
            <motion.div
              key="step-ready"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="apple-card rounded-[28px] p-7 text-center"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-apple-green/12 text-[#248A3D]">
                <Sparkles className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-2xl font-semibold tracking-[-0.025em] text-ink-primary">
                Your vault is ready
              </h2>
              <p className="mt-1.5 text-sm text-ink-secondary">
                {captured.length > 0
                  ? `${captured.length} thought${captured.length === 1 ? "" : "s"} already sorted into projects.`
                  : "Start speaking anytime — every recording stays private to your account."}
              </p>

              <div className="mt-5 rounded-2xl bg-subtle/70 p-4 text-left text-xs space-y-1.5">
                <p className="font-semibold text-ink-primary">Your baseline profile</p>
                <p className="text-ink-secondary">Role: {draftPrefs.life_profile.primary_role}</p>
                <p className="text-ink-secondary">Personal focus: {draftPrefs.life_profile.personal_focus}</p>
                <p className="text-ink-secondary">Peak energy: {draftPrefs.life_profile.peak_energy_window}</p>
              </div>

              <button
                type="button"
                onClick={() => void onComplete({ ...draftPrefs, calibrated: true }, 100)}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-apple-blue py-3 text-sm font-medium text-white shadow-[0_8px_20px_-6px_rgba(0,113,227,0.45)] hover:bg-apple-blueHover transition"
              >
                Open My ThoughtOS
                <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
