import { useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic,
  Square,
  ArrowRight,
  Check,
  Heart,
  RotateCcw,
  Sparkles,
  Brain,
} from "lucide-react";
import type { Thought, UserPreferences } from "../types";
import {
  buildLifeQuestionQueue,
  CORE_LIFE_QUESTIONS,
  type LifeQuestionCard,
} from "../lib/lifeQuestions";

interface StructureLifeDeckProps {
  thoughts: Thought[];
  prefs: UserPreferences;
  hp: number;
  hpPulseKey: number;
  onCompleteQuestion: (
    card: LifeQuestionCard,
    answer: string,
    originRect: DOMRect | null
  ) => void;
  onFinishCoreDeck: () => void;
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

export function StructureLifeDeck({
  thoughts,
  prefs,
  hp,
  hpPulseKey,
  onCompleteQuestion,
  onFinishCoreDeck,
}: StructureLifeDeckProps) {
  const [replayCore, setReplayCore] = useState(false);
  const [replayIdx, setReplayIdx] = useState(0);
  const [customText, setCustomText] = useState("");
  const [selectedOpt, setSelectedOpt] = useState<string>("");
  const [listening, setListening] = useState(false);
  const [lastAwarded, setLastAwarded] = useState<{ id: number; amount: number } | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const ctaRef = useRef<HTMLButtonElement | null>(null);

  const liveQueue = useMemo(
    () => buildLifeQuestionQueue(thoughts, prefs),
    [thoughts, prefs]
  );

  const activeQueue = replayCore ? CORE_LIFE_QUESTIONS : liveQueue;
  const activeIdx = replayCore ? replayIdx : 0;
  const card = activeQueue[activeIdx] ?? null;

  const refinements = useMemo(() => {
    const map = prefs.life_profile.refinements || {};
    return Object.values(map).sort((a, b) => b.answered_at.localeCompare(a.answered_at));
  }, [prefs.life_profile.refinements]);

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
    if (!card) return;
    const fallbackProfileValue = card.profileField
      ? String(prefs.life_profile[card.profileField] || "")
      : "";
    const answer = (customText.trim() || selectedOpt || fallbackProfileValue).trim();
    if (!answer) return;

    const originRect = ctaRef.current?.getBoundingClientRect() ?? null;
    const stampId = Date.now();
    setLastAwarded({ id: stampId, amount: card.hpReward });
    window.setTimeout(() => {
      setLastAwarded((curr) => (curr?.id === stampId ? null : curr));
    }, 950);

    onCompleteQuestion(card, answer, originRect);
    setCustomText("");
    setSelectedOpt("");

    if (replayCore) {
      if (replayIdx + 1 < CORE_LIFE_QUESTIONS.length) {
        setReplayIdx((n) => n + 1);
      } else {
        setReplayCore(false);
        setReplayIdx(0);
        onFinishCoreDeck();
      }
    } else if (!prefs.calibrated && card.kind === "core") {
      const remainingCore = liveQueue.filter(
        (q) => q.kind === "core" && q.id !== card.id
      );
      if (remainingCore.length === 0) {
        onFinishCoreDeck();
      }
    }
  };

  const currentAnswer = customText.trim() || selectedOpt;
  const adaptiveRemaining = liveQueue.filter((q) => q.kind === "adaptive").length;

  if (!card) {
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
            All caught up! New +5 HP questions appear automatically as you capture more thoughts, projects, and deadlines.
          </p>

          <motion.div
            key={`summary-hp-${hpPulseKey}`}
            initial={false}
            animate={{ scale: [1, 1.14, 1] }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-apple-red/[0.08] px-3.5 py-1 text-xs font-semibold text-[#D70015]"
          >
            <Heart className="h-3.5 w-3.5 fill-current" />
            <span className="tabular-nums">{hp} HP total</span>
          </motion.div>

          <div className="mt-6 space-y-2 text-left">
            {CORE_LIFE_QUESTIONS.map((q) => {
              const value = q.profileField
                ? String(prefs.life_profile[q.profileField] || "Not set")
                : "Not set";
              return (
                <div key={q.id} className="rounded-2xl bg-subtle/70 px-4 py-2.5">
                  <p className="text-[11px] font-medium text-ink-tertiary">{q.kicker}</p>
                  <p className="mt-0.5 text-sm font-medium text-ink-primary">{value}</p>
                </div>
              );
            })}
          </div>

          {refinements.some((r) => !CORE_LIFE_QUESTIONS.some((c) => c.id === r.id)) && (
            <div className="mt-5 border-t border-black/[0.06] pt-5 text-left">
              <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-apple-blue">
                <Brain className="h-3.5 w-3.5" />
                Learned from your thoughts
              </div>
              <div className="space-y-2">
                {refinements
                  .filter((r) => !CORE_LIFE_QUESTIONS.some((c) => c.id === r.id))
                  .slice(0, 6)
                  .map((r) => (
                    <div key={r.id} className="rounded-2xl bg-apple-blue/[0.05] px-4 py-2.5">
                      <p className="text-[11px] font-medium text-apple-blue">{r.kicker}</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">{r.question}</p>
                      <p className="mt-1 text-sm font-medium text-ink-primary">{r.answer}</p>
                    </div>
                  ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setReplayIdx(0);
              setReplayCore(true);
            }}
            className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-ink-primary px-5 py-2.5 text-xs font-medium text-white hover:bg-ink-body transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Replay Core Cards (+5 HP each)
          </button>
        </div>
      </motion.section>
    );
  }

  const totalCount = activeQueue.length;
  const displayPos = replayCore ? replayIdx + 1 : 1;
  const progressRatio = replayCore
    ? (replayIdx + 1) / Math.max(1, totalCount)
    : 1 / Math.max(1, totalCount);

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
          <span className="rounded-full bg-subtle px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink-secondary">
            {replayCore
              ? `${displayPos} / ${totalCount}`
              : `${totalCount} question${totalCount === 1 ? "" : "s"}`}
          </span>
        </div>

        <motion.div
          key={`deck-hp-${hpPulseKey}`}
          initial={false}
          animate={hpPulseKey > 0 ? { scale: [1, 1.22, 1] } : undefined}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="relative inline-flex items-center gap-1.5 rounded-full bg-apple-red/[0.09] px-3 py-1 text-xs font-semibold text-[#D70015]"
        >
          <Heart className="h-3.5 w-3.5 fill-current" />
          <span className="tabular-nums">{hp} HP</span>
          <AnimatePresence>
            {lastAwarded && (
              <motion.span
                key={lastAwarded.id}
                initial={{ opacity: 1, y: 0, scale: 0.9 }}
                animate={{ opacity: 0, y: -26, scale: 1.08 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute -top-3 right-0 text-xs font-bold text-[#248A3D]"
              >
                +{lastAwarded.amount} HP
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Progress Bar */}
      <div className="mb-5 flex gap-1.5 px-1">
        {replayCore ? (
          CORE_LIFE_QUESTIONS.map((q, i) => (
            <div key={q.id} className="h-1 flex-1 overflow-hidden rounded-full bg-black/[0.07]">
              <motion.div
                className="h-full rounded-full bg-apple-blue"
                initial={false}
                animate={{ width: i <= replayIdx ? "100%" : "0%" }}
                transition={{ duration: 0.3 }}
              />
            </div>
          ))
        ) : (
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[0.07]">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-apple-blue to-apple-purple"
              initial={false}
              animate={{ width: `${Math.max(12, Math.round(progressRatio * 100))}%` }}
              transition={{ duration: 0.35 }}
            />
          </div>
        )}
      </div>

      {/* Stacked Interactive Question Card */}
      <div className="relative min-h-[420px]">
        {totalCount > 1 && (
          <div className="pointer-events-none absolute inset-x-4 top-3 bottom-[-10px] rounded-[28px] border border-black/[0.04] bg-white/60 shadow-apple-sm" />
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={card.id}
            initial={{ opacity: 0, x: 28, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -28, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="apple-card relative z-10 flex flex-col rounded-[28px] p-6 sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-apple-blue">
                  {card.kind === "adaptive" ? (
                    <Brain className="h-3 w-3" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  {card.kicker}
                </span>
                {card.kind === "adaptive" && (
                  <span className="rounded-full bg-apple-purple/[0.1] px-2 py-0.5 text-[10px] font-semibold text-apple-purple">
                    From your thoughts
                  </span>
                )}
              </div>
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
              ref={ctaRef}
              type="button"
              data-testid="life-next-btn"
              whileTap={{ scale: 0.97 }}
              onClick={handleNext}
              disabled={!currentAnswer}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-apple-blue py-3 text-sm font-medium text-white shadow-[0_8px_20px_-6px_rgba(0,113,227,0.45)] hover:bg-apple-blueHover disabled:bg-black/10 disabled:text-ink-tertiary disabled:shadow-none transition"
            >
              {totalCount === 1 ? "Save Answer (+5 HP)" : "Next Card (+5 HP)"}
              <ArrowRight className="h-4 w-4" />
            </motion.button>
          </motion.div>
        </AnimatePresence>
      </div>

      {!replayCore && adaptiveRemaining > 0 && (
        <p className="mt-5 text-center text-[11px] text-ink-tertiary">
          {adaptiveRemaining} adaptive question{adaptiveRemaining === 1 ? "" : "s"} tailored from your captured ideas & deadlines.
        </p>
      )}
    </motion.section>
  );
}
