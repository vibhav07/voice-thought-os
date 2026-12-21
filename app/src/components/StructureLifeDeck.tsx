import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, Square, ArrowRight, Check, Heart, RotateCcw, Sparkles } from "lucide-react";
import type { LifeProfile } from "../types";

interface StructureLifeDeckProps {
  profile: LifeProfile;
  calibrated: boolean;
  hp: number;
  onCompleteCard: (field: keyof LifeProfile, value: string, earnedHp: number) => void;
  onFinishDeck: (bonusHp: number) => void;
}

interface QuestionCard {
  id: keyof LifeProfile;
  kicker: string;
  question: string;
  subtitle: string;
  options: string[];
  placeholder: string;
  hpReward: number;
}

const QUESTIONS: QuestionCard[] = [
  {
    id: "primary_role",
    kicker: "Work Rhythm",
    question: "What takes up most of your weekday?",
    subtitle: "Helps ThoughtOS spot work recordings and route them into the right projects.",
    options: [
      "Product / Strategy",
      "Engineering / Building",
      "Design / Creative",
      "Operations / Founding",
    ],
    placeholder: "Or speak / type your exact role…",
    hpReward: 20,
  },
  {
    id: "personal_focus",
    kicker: "Personal Life",
    question: "What personal goal matters most this month?",
    subtitle: "So reminders, reading, and errands stay neatly grouped outside work.",
    options: [
      "Visa & Travel Admin",
      "Health & Consistency",
      "Reading & Skill Growth",
      "Side Project Launch",
    ],
    placeholder: "Or say what you’re working on personally…",
    hpReward: 20,
  },
  {
    id: "peak_energy_window",
    kicker: "Energy Map",
    question: "When does your brain feel sharpest?",
    subtitle: "We’ll save High-HP Dopamine Cookies for your peak hours.",
    options: [
      "Early morning (06:00–09:30)",
      "Late morning (09:30–12:30)",
      "Afternoon (14:00–17:30)",
      "Late night (21:00–00:30)",
    ],
    placeholder: "Or describe your natural energy rhythm…",
    hpReward: 20,
  },
  {
    id: "focus_blocker",
    kicker: "Friction Check",
    question: "What usually breaks your focus?",
    subtitle: "Helps the Roll the Dice picker give you the easiest possible starting cookie.",
    options: [
      "Too many small tasks at once",
      "Big intimidating projects",
      "Meetings & Slack pings",
      "Starting feels too heavy",
    ],
    placeholder: "Or share your honest focus blocker…",
    hpReward: 20,
  },
  {
    id: "nudge_style",
    kicker: "Coaching Style",
    question: "How should ThoughtOS nudge you?",
    subtitle: "Sets the tone for your daily rings, confetti wins, and drive confirmations.",
    options: [
      "Calm & minimal",
      "Playful game-like XP",
      "Direct coach energy",
      "Gentle low-pressure",
    ],
    placeholder: "Or tell us how you like to be encouraged…",
    hpReward: 20,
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

export function StructureLifeDeck({
  profile,
  calibrated,
  hp,
  onCompleteCard,
  onFinishDeck,
}: StructureLifeDeckProps) {
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState(calibrated);
  const [customText, setCustomText] = useState("");
  const [selectedOpt, setSelectedOpt] = useState<string>("");
  const [listening, setListening] = useState(false);
  const [flashHp, setFlashHp] = useState<number | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  const card = QUESTIONS[idx];

  const startVoice = () => {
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
        let text = "";
        for (let i = 0; i < event.results.length; i++) {
          text += event.results[i][0].transcript + " ";
        }
        setCustomText(text.trim());
        setSelectedOpt("");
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

  const handleNext = () => {
    const answer = (customText.trim() || selectedOpt || String(profile[card.id] || "")).trim();
    if (!answer) return;

    onCompleteCard(card.id, answer, card.hpReward);
    setFlashHp(card.hpReward);
    window.setTimeout(() => setFlashHp(null), 900);

    setCustomText("");
    setSelectedOpt("");
    if (idx + 1 < QUESTIONS.length) {
      setIdx((n) => n + 1);
    } else {
      setDone(true);
      onFinishDeck(50);
    }
  };

  const currentAnswer = customText.trim() || selectedOpt;

  if (done) {
    return (
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-lg pt-8 pb-6"
      >
        <div className="apple-card rounded-[28px] p-7 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-apple-green/12 text-[#248A3D]">
            <Check className="h-7 w-7" strokeWidth={2.5} />
          </div>
          <h2 className="mt-4 text-2xl font-semibold tracking-[-0.02em] text-ink-primary">
            Your life map is tuned
          </h2>
          <p className="mt-1.5 text-sm text-ink-secondary">
            ThoughtOS now uses these answers whenever you capture a voice note or roll a Dopamine Cookie.
          </p>

          <div className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-apple-red/[0.08] px-3.5 py-1 text-xs font-semibold text-[#D70015]">
            <Heart className="h-3.5 w-3.5 fill-current" />
            {hp} HP earned
          </div>

          <div className="mt-6 space-y-2 text-left">
            {QUESTIONS.map((q) => (
              <div key={q.id} className="rounded-2xl bg-subtle/70 px-4 py-2.5">
                <p className="text-[11px] font-medium text-ink-tertiary">{q.kicker}</p>
                <p className="mt-0.5 text-sm font-medium text-ink-primary">
                  {String(profile[q.id] || "Not set")}
                </p>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setIdx(0);
              setDone(false);
            }}
            className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-ink-primary px-5 py-2.5 text-xs font-medium text-white hover:bg-ink-body transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Replay Cards (+HP)
          </button>
        </div>
      </motion.section>
    );
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto max-w-lg pt-6 pb-8"
    >
      {/* Top Progress + HP Pill */}
      <div className="mb-5 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-ink-primary">
            Structure Your Life
          </span>
          <span className="text-xs tabular-nums text-ink-tertiary">
            {idx + 1} / {QUESTIONS.length}
          </span>
        </div>

        <div className="relative inline-flex items-center gap-1.5 rounded-full bg-apple-red/[0.09] px-3 py-1 text-xs font-semibold text-[#D70015]">
          <Heart className="h-3.5 w-3.5 fill-current" />
          <span className="tabular-nums">{hp} HP</span>
          <AnimatePresence>
            {flashHp && (
              <motion.span
                initial={{ opacity: 1, y: 0 }}
                animate={{ opacity: 0, y: -22 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.75 }}
                className="pointer-events-none absolute -top-3 right-0 text-xs font-bold text-apple-green"
              >
                +{flashHp} HP
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Progress Segmented Dots */}
      <div className="mb-5 flex gap-1.5 px-1">
        {QUESTIONS.map((_, i) => (
          <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-black/[0.07]">
            <motion.div
              className="h-full rounded-full bg-apple-blue"
              initial={false}
              animate={{ width: i <= idx ? "100%" : "0%" }}
              transition={{ duration: 0.3 }}
            />
          </div>
        ))}
      </div>

      {/* Stacked Interactive Question Card */}
      <div className="relative min-h-[420px]">
        {/* Subtle depth card behind */}
        <div className="pointer-events-none absolute inset-x-4 top-3 bottom-[-10px] rounded-[28px] border border-black/[0.04] bg-white/60 shadow-apple-sm" />

        <AnimatePresence mode="wait">
          <motion.div
            key={card.id}
            initial={{ opacity: 0, x: 40, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -40, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 340, damping: 28 }}
            className="apple-card relative z-10 flex flex-col rounded-[28px] p-6 sm:p-7"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-apple-blue">
                <Sparkles className="h-3 w-3" />
                {card.kicker}
              </span>
              <span className="rounded-full bg-apple-green/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#248A3D]">
                +{card.hpReward} HP
              </span>
            </div>

            <h2 className="mt-3 text-2xl font-semibold leading-snug tracking-[-0.025em] text-ink-primary">
              {card.question}
            </h2>
            <p className="mt-1.5 text-sm text-ink-secondary">{card.subtitle}</p>

            {/* MCQ Option Pills */}
            <div className="mt-5 space-y-2.5">
              {card.options.map((opt) => {
                const active = selectedOpt === opt && !customText.trim();
                return (
                  <motion.button
                    key={opt}
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setSelectedOpt(opt);
                      setCustomText("");
                    }}
                    className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm font-medium transition ${
                      active
                        ? "border-apple-blue bg-apple-blue/[0.08] text-apple-blue"
                        : "border-black/[0.06] bg-subtle/70 text-ink-primary hover:bg-subtle"
                    }`}
                  >
                    <span>{opt}</span>
                    {active && <Check className="h-4 w-4 shrink-0 text-apple-blue" />}
                  </motion.button>
                );
              })}
            </div>

            {/* Custom Voice + Text Input */}
            <div className="mt-4 flex items-center gap-2 rounded-full border border-black/[0.08] bg-white py-1.5 pl-3.5 pr-1.5 shadow-sm focus-within:ring-2 focus-within:ring-apple-blue/20">
              <input
                value={customText}
                onChange={(e) => {
                  setCustomText(e.target.value);
                  if (e.target.value.trim()) setSelectedOpt("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && currentAnswer) {
                    e.preventDefault();
                    handleNext();
                  }
                }}
                placeholder={card.placeholder}
                className="min-w-0 flex-1 bg-transparent text-xs text-ink-primary placeholder:text-ink-tertiary focus:outline-none"
              />
              <button
                type="button"
                onClick={startVoice}
                aria-label={listening ? "Stop recording" : "Speak custom answer"}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white transition ${
                  listening ? "mic-pulse bg-apple-red" : "bg-ink-primary hover:bg-ink-body"
                }`}
              >
                {listening ? (
                  <Square className="h-3 w-3 fill-current" />
                ) : (
                  <Mic className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {/* Next Card CTA */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={handleNext}
              disabled={!currentAnswer}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-apple-blue py-3 text-sm font-medium text-white shadow-[0_8px_20px_-6px_rgba(0,113,227,0.45)] hover:bg-apple-blueHover disabled:bg-black/10 disabled:text-ink-tertiary disabled:shadow-none transition"
            >
              {idx + 1 === QUESTIONS.length ? "Finish & Claim +50 HP" : "Next Card"}
              <ArrowRight className="h-4 w-4" />
            </motion.button>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
