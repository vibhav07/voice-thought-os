import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Check, X } from "lucide-react";
import type { IntentType } from "../types";
import { CardIcon } from "./CardIcon";
import {
  assignWordsToCards,
  type PreviewCard,
  type StreamWord,
} from "../lib/speechStream";

export type StreamPhase = "idle" | "streaming" | "absorbing" | "dissolving";

interface VoiceWordStreamProps {
  phase: StreamPhase;
  words: StreamWord[];
  previewCards: PreviewCard[];
  isRouting: boolean;
  speechActive?: boolean;
  theme?: "light" | "dark";
  onCommitNow?: () => void;
  onCancel?: () => void;
}

interface WordFlight {
  dx: number;
  dy: number;
  delay: number;
  cardIndex: number;
}

const INTENT_DOT: Record<IntentType, string> = {
  idea: "bg-apple-orange",
  reminder: "bg-apple-red",
  note: "bg-apple-indigo",
  chart: "bg-apple-blue",
  spec: "bg-apple-purple",
};

const LISTENING_BARS = [
  { id: 0, base: 6, peak: 16, dur: 0.62, delay: 0 },
  { id: 1, base: 8, peak: 22, dur: 0.54, delay: 0.08 },
  { id: 2, base: 10, peak: 26, dur: 0.48, delay: 0.16 },
  { id: 3, base: 8, peak: 20, dur: 0.58, delay: 0.12 },
  { id: 4, base: 6, peak: 15, dur: 0.66, delay: 0.04 },
];

export function VoiceWordStream({
  phase,
  words,
  previewCards,
  isRouting,
  speechActive = false,
  theme = "light",
  onCommitNow,
  onCancel,
}: VoiceWordStreamProps) {
  const prefersReducedMotion = useReducedMotion();
  const isDark = theme === "dark";
  const wordRefs = useRef<Map<number, HTMLSpanElement>>(new Map());
  const cardRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const [flights, setFlights] = useState<Map<number, WordFlight>>(() => new Map());

  const effectiveCards = useMemo<PreviewCard[]>(() => {
    if (previewCards.length > 0) return previewCards;
    if (phase === "absorbing" && words.length > 0) {
      return [
        {
          id: "fallback-preview",
          domain: "personal",
          intent: "idea",
          projectName: "Organizing Thought",
          title: words.map((w) => w.text).join(" ").slice(0, 48),
          rawSnippet: words.map((w) => w.text).join(" "),
        },
      ];
    }
    return [];
  }, [previewCards, phase, words]);

  const cardAssignments = useMemo(
    () => assignWordsToCards(words, effectiveCards),
    [words, effectiveCards]
  );

  // Measure word -> destination card vectors once when entering "absorbing"
  useLayoutEffect(() => {
    if (phase !== "absorbing") {
      if (flights.size > 0) setFlights(new Map());
      return;
    }

    const nextFlights = new Map<number, WordFlight>();
    const step = Math.min(0.042, 0.52 / Math.max(1, words.length));

    words.forEach((word, i) => {
      const cardIdx = cardAssignments[i] ?? 0;
      const wordEl = wordRefs.current.get(word.index);
      const cardEl = cardRefs.current.get(cardIdx) || cardRefs.current.get(0);

      let dx = 0;
      let dy = 58;
      if (wordEl && cardEl) {
        const wRect = wordEl.getBoundingClientRect();
        const cRect = cardEl.getBoundingClientRect();
        if (wRect.width > 0 && cRect.width > 0 && cRect.height > 0) {
          dx = cRect.left + cRect.width / 2 - (wRect.left + wRect.width / 2);
          dy = cRect.top + cRect.height / 2 - (wRect.top + wRect.height / 2);
        }
      }

      nextFlights.set(word.index, {
        dx,
        dy,
        delay: prefersReducedMotion ? 0 : i * step,
        cardIndex: cardIdx,
      });
    });

    setFlights(nextFlights);
  }, [phase, words, cardAssignments, effectiveCards.length, prefersReducedMotion]);

  const absorbProgressDuration = Math.min(0.92, 0.48 + words.length * 0.022);

  return (
    <AnimatePresence>
      {phase !== "idle" && (
        <motion.div
          key="voice-word-stream-wrapper"
          data-testid="voice-word-stream"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{
            opacity: { duration: 0.16, ease: "easeOut" },
            height: { duration: 0.18, ease: [0.22, 1, 0.36, 1] },
          }}
          className="w-full overflow-hidden"
        >
          <div
            className={`mx-auto mt-3 flex w-full max-w-2xl flex-col items-center rounded-[28px] border px-5 py-5 backdrop-blur-xl ${
              isDark
                ? "border-white/12 bg-white/[0.07]"
                : "border-black/[0.06] bg-white/85 shadow-apple-sm"
            }`}
          >
            {/* Word Stream Canvas — swap immediately with zero exit lag */}
            {words.length === 0 && phase === "streaming" ? (
              <motion.div
                key="stream-listening-pulse"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ opacity: { duration: 0.14 } }}
                className="flex min-h-[44px] flex-col items-center justify-center gap-2"
              >
                <div className="flex h-7 items-center justify-center gap-1" aria-hidden="true">
                  {LISTENING_BARS.map((bar) => (
                    <motion.span
                      key={bar.id}
                      animate={
                        prefersReducedMotion
                          ? { height: bar.base }
                          : {
                              height: speechActive
                                ? [bar.base, bar.peak, bar.base]
                                : [bar.base, bar.base + 5, bar.base],
                            }
                      }
                      transition={{
                        duration: bar.dur,
                        repeat: Infinity,
                        ease: "easeInOut",
                        delay: bar.delay,
                      }}
                      className={`w-[3px] rounded-full ${
                        isDark ? "bg-apple-blue/90" : "bg-apple-blue/75"
                      }`}
                    />
                  ))}
                </div>
                <span
                  className={`text-[12.5px] font-medium ${
                    isDark ? "text-white/60" : "text-ink-tertiary"
                  }`}
                >
                  Listening… start speaking
                </span>
              </motion.div>
            ) : (
              <motion.div
                key="stream-words-flow"
                initial={{ opacity: 1 }}
                animate={{ opacity: 1 }}
                className="relative flex min-h-[44px] w-full flex-wrap items-baseline justify-center gap-x-1.5 gap-y-1 text-center text-[18px] font-medium leading-snug tracking-[-0.015em] sm:text-[20px]"
              >
                  {words.map((word) => {
                    const flight = flights.get(word.index);
                    const isAbsorbing = phase === "absorbing";
                    const isDissolving = phase === "dissolving";
                    const targetIsWork =
                      effectiveCards[flight?.cardIndex ?? 0]?.domain === "work";

                    const wordColor = isAbsorbing
                      ? targetIsWork
                        ? "text-apple-blue"
                        : "text-apple-purple"
                      : word.isFinal
                        ? isDark
                          ? "text-white"
                          : "text-ink-primary"
                        : isDark
                          ? "text-white/60"
                          : "text-apple-blue/80";

                    const targetDx = flight?.dx ?? 0;
                    const targetDy = flight?.dy ?? 58;
                    const delay = flight?.delay ?? 0;

                    return (
                      <motion.span
                        key={word.id}
                        ref={(el) => {
                          if (el) wordRefs.current.set(word.index, el);
                          else wordRefs.current.delete(word.index);
                        }}
                        initial={
                          prefersReducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, y: 7, scale: 0.94 }
                        }
                        animate={
                          isAbsorbing
                            ? prefersReducedMotion
                              ? { opacity: 0 }
                              : {
                                  x: [0, targetDx * 0.42, targetDx],
                                  y: [0, -14 + targetDy * 0.2, targetDy],
                                  scale: [1, 1.06, 0.28],
                                  opacity: [1, 1, 0],
                                  filter: ["blur(0px)", "blur(0px)", "blur(3px)"],
                                }
                            : isDissolving
                              ? { opacity: 0, scale: 0.28 }
                              : { x: 0, y: 0, scale: 1, opacity: 1, filter: "blur(0px)" }
                        }
                        transition={
                          isAbsorbing
                            ? prefersReducedMotion
                              ? { duration: 0.16 }
                              : {
                                  duration: 0.46,
                                  delay,
                                  ease: [0.22, 1, 0.36, 1],
                                }
                            : {
                                opacity: { duration: 0.14, ease: "easeOut" },
                                y: { type: "spring", stiffness: 520, damping: 32 },
                                scale: { type: "spring", stiffness: 520, damping: 32 },
                              }
                        }
                        className={`inline-block will-change-transform transition-colors duration-150 ${wordColor}`}
                      >
                        {word.text}
                      </motion.span>
                    );
                  })}

                  {phase === "streaming" && (
                    <motion.span
                      key="stream-cursor-dot"
                      aria-hidden="true"
                      animate={
                        prefersReducedMotion
                          ? { opacity: 0.85 }
                          : { opacity: [0.95, 0.25, 0.95], scale: [1, 0.82, 1] }
                      }
                      transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
                      className={`ml-0.5 inline-block h-2 w-2 self-center rounded-full ${
                        isDark ? "bg-apple-red" : "bg-apple-blue"
                      }`}
                    />
                  )}
              </motion.div>
            )}

            {/* Target Preview Card Pills */}
            <AnimatePresence>
              {effectiveCards.length > 0 && (
                <motion.div
                  key="stream-preview-cards"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 12 }}
                  transition={{
                    opacity: { duration: 0.2, ease: "easeOut" },
                    y: { type: "spring", stiffness: 360, damping: 30 },
                  }}
                  className="mt-4 flex flex-wrap items-stretch justify-center gap-2.5"
                >
                  {effectiveCards.map((card, cIdx) => {
                    const isWork = card.domain === "work";
                    const isAbsorbing = phase === "absorbing";
                    const isDissolving = phase === "dissolving";
                    const accentDot = isWork ? "bg-apple-blue" : "bg-apple-purple";
                    const accentBar = isWork ? "bg-apple-blue" : "bg-apple-purple";
                    const accentBorder = isAbsorbing
                      ? isWork
                        ? isDark
                          ? "border-apple-blue/60"
                          : "border-apple-blue/35"
                        : isDark
                          ? "border-apple-purple/60"
                          : "border-apple-purple/35"
                      : isDark
                        ? "border-white/15"
                        : "border-black/[0.07]";

                    return (
                      <motion.div
                        key={card.id}
                        ref={(el) => {
                          if (el) cardRefs.current.set(cIdx, el);
                          else cardRefs.current.delete(cIdx);
                        }}
                        data-testid="voice-stream-card-preview"
                        initial={
                          prefersReducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, y: 10, scale: 0.94 }
                        }
                        animate={
                          isDissolving
                            ? { opacity: 0, y: 34, scale: 0.88 }
                            : isAbsorbing && !prefersReducedMotion
                              ? { opacity: 1, y: 0, scale: [1, 1.035, 1] }
                              : { opacity: 1, y: 0, scale: 1 }
                        }
                        exit={{ opacity: 0, y: 16, scale: 0.92 }}
                        transition={
                          isDissolving
                            ? { duration: 0.26, ease: "easeIn" }
                            : isAbsorbing
                              ? {
                                  scale: {
                                    duration: 0.42,
                                    delay: Math.min(0.24, absorbProgressDuration * 0.45),
                                    ease: "easeOut",
                                  },
                                  opacity: { duration: 0.16 },
                                }
                              : {
                                  opacity: { duration: 0.18, ease: "easeOut" },
                                  y: { type: "spring", stiffness: 400, damping: 28 },
                                  scale: { type: "spring", stiffness: 400, damping: 28 },
                                }
                        }
                        className={`relative overflow-hidden rounded-2xl border px-3.5 py-2 text-left transition-colors ${accentBorder} ${
                          isDark
                            ? "bg-white/10 backdrop-blur-md"
                            : "bg-white shadow-apple-sm"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <CardIcon
                            title={card.title}
                            projectName={card.projectName}
                            intent={card.intent}
                            domain={card.domain}
                            size="xs"
                            theme={theme}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`max-w-[140px] truncate text-[11px] font-semibold ${
                                  isDark ? "text-white" : "text-ink-primary"
                                }`}
                              >
                                {card.projectName}
                              </span>
                              <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                  INTENT_DOT[card.intent] || INTENT_DOT.idea
                                }`}
                              />
                            </div>
                            <p
                              className={`mt-0.5 max-w-[180px] truncate text-[12px] ${
                                isDark ? "text-white/65" : "text-ink-secondary"
                              }`}
                            >
                              {card.title}
                            </p>
                          </div>
                        </div>

                        {isAbsorbing && isRouting && (
                          <div className="mt-1 flex items-center gap-1">
                            <motion.span
                              animate={
                                prefersReducedMotion
                                  ? { opacity: 0.8 }
                                  : { opacity: [0.35, 1, 0.35] }
                              }
                              transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
                              className={`h-1 w-1 rounded-full ${accentDot}`}
                            />
                            <span
                              className={`text-[10px] font-medium ${
                                isDark ? "text-white/55" : "text-ink-tertiary"
                              }`}
                            >
                              Crystallizing…
                            </span>
                          </div>
                        )}

                        {/* Progress sweep bar as words land into the card */}
                        {isAbsorbing && (
                          <motion.span
                            aria-hidden="true"
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{
                              duration: absorbProgressDuration,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            style={{ transformOrigin: "left center" }}
                            className={`pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] ${accentBar}`}
                          />
                        )}
                      </motion.div>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Quick Controls (light mode live mic) */}
            <AnimatePresence>
              {!isDark &&
                phase === "streaming" &&
                words.length > 0 &&
                (onCommitNow || onCancel) && (
                  <motion.div
                    key="stream-quick-controls"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ opacity: { duration: 0.16 } }}
                    className="mt-3.5 flex items-center justify-center gap-2"
                  >
                    {onCancel && (
                      <button
                        type="button"
                        onClick={onCancel}
                        aria-label="Cancel voice capture"
                        className="inline-flex items-center gap-1 rounded-full bg-subtle px-3 py-1.5 text-xs font-medium text-ink-secondary hover:bg-black/[0.07] hover:text-ink-primary transition"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    )}
                    {onCommitNow && (
                      <button
                        type="button"
                        onClick={onCommitNow}
                        className="inline-flex items-center gap-1 rounded-full bg-apple-blue px-3.5 py-1.5 text-xs font-semibold text-white shadow-apple-sm hover:bg-apple-blueHover transition"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
                        Done · Create Cards
                      </button>
                    )}
                  </motion.div>
                )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
