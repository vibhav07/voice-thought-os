import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Dices,
  Play,
  Pause,
  RotateCcw,
  Check,
  Calendar,
  Zap,
  Clock,
  Lock,
  Cookie,
} from "lucide-react";
import type { EnergyLevel, GamificationStats, Thought, UserPreferences } from "../types";
import { isWithinWorkHours } from "../lib/ics";
import { getCookieMeta, is30mUnlocked, UNLOCK_30M_THRESHOLD } from "../lib/cookie";
import { CardIcon } from "./CardIcon";

interface DicePomodoroProps {
  thoughts: Thought[];
  prefs: UserPreferences;
  stats: GamificationStats;
  initialPick?: { thoughtId: string; taskId?: string } | null;
  onCompleteCookie: (
    thoughtId: string,
    taskId: string,
    durationMin: 15 | 30,
    xp: number,
    hpBonus: number
  ) => void;
  onDownloadIcs: (thought: Thought, title?: string, durationMin?: number) => void;
}

interface CookieCandidate {
  thought: Thought;
  taskId: string;
  title: string;
  durationMin: 15 | 30;
  energy: EnergyLevel;
  hpTier: EnergyLevel;
  hpLabel: string;
  xp: number;
  hpBonus: number;
}

const CONFETTI_COLORS = ["#0071E3", "#34C759", "#FF9500", "#AF52DE", "#FF3B30", "#5856D6"];

function SplitFlapDigit({ value, rolling }: { value: string; rolling: boolean }) {
  return (
    <div
      className="relative h-[68px] w-[48px] overflow-hidden rounded-[12px] bg-[#1D1D1F] shadow-[0_6px_16px_-4px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.16)] sm:h-[76px] sm:w-[54px]"
      style={{ perspective: "420px" }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/[0.11] to-transparent" />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={value}
          initial={{ rotateX: -85, opacity: 0.4 }}
          animate={{ rotateX: 0, opacity: 1 }}
          exit={{ rotateX: 85, opacity: 0 }}
          transition={{
            duration: rolling ? 0.11 : 0.34,
            ease: rolling ? "easeOut" : [0.22, 1, 0.36, 1],
          }}
          style={{ transformOrigin: "50% 50%", backfaceVisibility: "hidden" }}
          className="flex h-full w-full items-center justify-center text-[40px] font-semibold leading-none tabular-nums text-[#FBFBFD] sm:text-[46px]"
        >
          {value}
        </motion.div>
      </AnimatePresence>
      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-black/75 shadow-[0_1px_0_rgba(255,255,255,0.08)]" />
      <div className="pointer-events-none absolute left-0 top-1/2 h-2.5 w-[2.5px] -translate-y-1/2 rounded-r bg-white/15" />
      <div className="pointer-events-none absolute right-0 top-1/2 h-2.5 w-[2.5px] -translate-y-1/2 rounded-l bg-white/15" />
    </div>
  );
}

export function DicePomodoro({
  thoughts,
  prefs,
  stats,
  initialPick,
  onCompleteCookie,
  onDownloadIcs,
}: DicePomodoroProps) {
  const unlocked30 = is30mUnlocked(stats.cookies_completed);
  const remainingToUnlock = Math.max(0, UNLOCK_30M_THRESHOLD - stats.cookies_completed);

  const [energy, setEnergy] = useState<EnergyLevel>("low");
  const [timeSlot, setTimeSlot] = useState<15 | 30>(15);
  const [rolling, setRolling] = useState(false);
  const [selected, setSelected] = useState<CookieCandidate | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(15 * 60);
  const [displayDigits, setDisplayDigits] = useState<string[]>(["1", "5", "0", "0"]);
  const [running, setRunning] = useState(false);
  const [celebrationMsg, setCelebrationMsg] = useState<string>("");
  const scrambleRef = useRef<number | null>(null);

  const inWorkHours = isWithinWorkHours(prefs);

  const pool = useMemo<CookieCandidate[]>(() => {
    const items: CookieCandidate[] = [];
    for (const t of thoughts) {
      for (const mt of t.micro_tasks || []) {
        if (!mt.done) {
          const meta = getCookieMeta(mt);
          items.push({
            thought: t,
            taskId: mt.id,
            title: mt.title,
            durationMin: mt.duration_min,
            energy: mt.energy,
            hpTier: meta.hpTier,
            hpLabel: meta.label,
            xp: meta.xp,
            hpBonus: meta.hpBonus,
          });
        }
      }
    }
    return items;
  }, [thoughts]);

  const unlockedPool = useMemo(
    () => (unlocked30 ? pool : pool.filter((c) => c.durationMin === 15)),
    [pool, unlocked30]
  );

  useEffect(() => {
    if (rolling) return;
    const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
    const ss = String(secondsLeft % 60).padStart(2, "0");
    setDisplayDigits([mm[0], mm[1], ss[0], ss[1]]);
  }, [secondsLeft, rolling]);

  useEffect(() => {
    if (!initialPick) return;
    const match = unlockedPool.find(
      (c) =>
        c.thought.id === initialPick.thoughtId &&
        (!initialPick.taskId || c.taskId === initialPick.taskId)
    );
    if (match) {
      setSelected(match);
      setSecondsLeft(match.durationMin * 60);
      setRunning(false);
    }
  }, [initialPick, unlockedPool]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          if (selected) handleFinish(selected);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, selected]);

  useEffect(() => {
    return () => {
      if (scrambleRef.current) window.clearTimeout(scrambleRef.current);
    };
  }, []);

  const rollDice = () => {
    if (unlockedPool.length === 0 || rolling) return;
    setRolling(true);
    setRunning(false);
    setCelebrationMsg("");

    const energyRank: Record<EnergyLevel, number> = { low: 1, medium: 2, high: 3 };
    const effectiveMax = unlocked30 ? timeSlot : 15;
    let filtered = unlockedPool.filter(
      (c) => c.durationMin <= effectiveMax && energyRank[c.energy] <= energyRank[energy]
    );
    if (filtered.length === 0) filtered = unlockedPool.filter((c) => c.durationMin <= effectiveMax);
    if (filtered.length === 0) filtered = unlockedPool;

    // Prioritize Low HP cookies when user is warming up (< 2 completed)
    if (!unlocked30) {
      const lowFirst = filtered.filter((c) => c.hpTier === "low");
      if (lowFirst.length > 0) filtered = lowFirst;
    }

    const preferred = filtered.filter((c) =>
      inWorkHours ? c.thought.domain === "work" : c.thought.domain !== "work"
    );
    const rollPool = preferred.length > 0 && Math.random() < 0.72 ? preferred : filtered;
    const others = rollPool.filter((c) => c.taskId !== selected?.taskId);
    const finalPool = others.length > 0 ? others : rollPool;
    const winner = finalPool[Math.floor(Math.random() * finalPool.length)];

    let tick = 0;
    const runScramble = () => {
      tick += 1;
      if (tick <= 9) {
        setDisplayDigits([
          String(Math.floor(Math.random() * 4)),
          String(Math.floor(Math.random() * 10)),
          String(Math.floor(Math.random() * 6)),
          String(Math.floor(Math.random() * 10)),
        ]);
        const delay = tick < 6 ? 70 : 110 + (tick - 6) * 35;
        scrambleRef.current = window.setTimeout(runScramble, delay);
      } else {
        const finalMm = String(winner.durationMin).padStart(2, "0");
        setSelected(winner);
        setSecondsLeft(winner.durationMin * 60);
        setDisplayDigits([finalMm[0], finalMm[1], "0", "0"]);
        setRolling(false);
      }
    };
    runScramble();
  };

  const handleFinish = (item: CookieCandidate) => {
    setRunning(false);
    setCelebrationMsg(`Cookie earned · +${item.xp} XP · +${item.hpBonus} HP`);
    onCompleteCookie(item.thought.id, item.taskId, item.durationMin, item.xp, item.hpBonus);
    setSelected(null);
    window.setTimeout(() => setCelebrationMsg(""), 2600);
  };

  const totalSec = (selected?.durationMin || timeSlot) * 60;
  const pct = 1 - secondsLeft / Math.max(1, totalSec);
  const radius = 148;
  const circ = 2 * Math.PI * radius;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ opacity: { duration: 0.25 }, y: { type: "spring", stiffness: 280, damping: 26 } }}
      className="relative mx-auto flex max-w-lg flex-col items-center pt-5 pb-6 sm:pt-8"
    >
      {/* Confetti Celebration */}
      <AnimatePresence>
        {celebrationMsg && (
          <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
            {Array.from({ length: 30 }).map((_, i) => {
              const angle = (i / 30) * Math.PI * 2;
              const dist = 120 + (i % 5) * 46;
              return (
                <motion.span
                  key={i}
                  initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                  animate={{
                    x: Math.cos(angle) * dist,
                    y: Math.sin(angle) * dist - 40,
                    scale: [0, 1.25, 0.8],
                    rotate: i * 35,
                    opacity: [1, 1, 0],
                  }}
                  transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute h-3 w-3 rounded-full"
                  style={{ backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length] }}
                />
              );
            })}
            <motion.div
              initial={{ scale: 0.72, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.88, opacity: 0 }}
              className="rounded-full bg-ink-primary px-6 py-3 text-sm font-semibold text-white shadow-apple-lg"
            >
              {celebrationMsg}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Duration (15m unlocked, 30m progressive unlock) + Energy Pills */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <div className="inline-flex items-center gap-0.5 rounded-full bg-subtle p-1">
          <button
            type="button"
            onClick={() => {
              setTimeSlot(15);
              if (!running && !selected) setSecondsLeft(15 * 60);
            }}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition ${
              timeSlot === 15 ? "bg-white text-ink-primary shadow-sm" : "text-ink-secondary"
            }`}
          >
            <Clock className="h-3 w-3" />
            15m
          </button>

          <button
            type="button"
            disabled={!unlocked30}
            onClick={() => {
              setTimeSlot(30);
              if (!running && !selected) setSecondsLeft(30 * 60);
            }}
            title={
              unlocked30
                ? "30m High-HP Cookies unlocked"
                : `Complete ${remainingToUnlock} more cookie to unlock 30m High-HP cookies`
            }
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition ${
              !unlocked30
                ? "cursor-not-allowed text-ink-tertiary opacity-70"
                : timeSlot === 30
                  ? "bg-white text-ink-primary shadow-sm"
                  : "text-ink-secondary"
            }`}
          >
            {unlocked30 ? <Clock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
            30m
          </button>
        </div>

        <div className="inline-flex items-center gap-0.5 rounded-full bg-subtle p-1">
          {(["low", "medium", "high"] as EnergyLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setEnergy(lvl)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium capitalize transition ${
                energy === lvl ? "bg-white text-ink-primary shadow-sm" : "text-ink-secondary"
              }`}
            >
              <Zap className="h-3 w-3" />
              {lvl === "medium" ? "Med" : lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Progressive Unlock Status */}
      <p className="mt-3 text-xs text-ink-tertiary">
        {unlocked30
          ? `30m High-HP Cookies unlocked · ${inWorkHours ? "Work hours" : "Personal time"}`
          : `Complete ${remainingToUnlock} more ${remainingToUnlock === 1 ? "cookie" : "cookies"} to unlock 30m High-HP (+90 XP)`}
      </p>

      {/* Active / Rolled Dopamine Cookie */}
      <div className="mt-4 min-h-[76px] w-full px-2 text-center">
        <AnimatePresence mode="wait">
          {rolling ? (
            <motion.div
              key="rolling-status"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="pt-3"
            >
              <p className="text-sm font-medium text-apple-blue">Baking a Dopamine Cookie…</p>
            </motion.div>
          ) : selected ? (
            <motion.div
              key={selected.taskId}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    selected.thought.domain === "work"
                      ? "bg-apple-blue/[0.08] text-apple-blue"
                      : "bg-apple-purple/[0.09] text-apple-purple"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      selected.thought.domain === "work" ? "bg-apple-blue" : "bg-apple-purple"
                    }`}
                  />
                  {selected.thought.project_name || selected.thought.project_tag}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    selected.hpTier === "high"
                      ? "bg-apple-red/10 text-[#D70015]"
                      : selected.hpTier === "medium"
                        ? "bg-apple-orange/12 text-[#C93400]"
                        : "bg-apple-green/12 text-[#248A3D]"
                  }`}
                >
                  {selected.hpLabel} · +{selected.xp} XP
                </span>
              </div>
              <div className="mt-2.5 flex items-center justify-center gap-2.5">
                <CardIcon
                  title={selected.title}
                  projectName={selected.thought.project_name}
                  projectTag={selected.thought.project_tag}
                  intent={selected.thought.intent}
                  domain={selected.thought.domain}
                  size="sm"
                />
                <h2 className="text-left text-xl font-semibold leading-snug tracking-[-0.02em] text-ink-primary">
                  {selected.title}
                </h2>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="empty-roll"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pt-2"
            >
              <p className="inline-flex items-center gap-1.5 text-lg font-medium text-ink-primary">
                <Cookie className="h-4 w-4 text-apple-orange" />
                {unlockedPool.length} Dopamine Cookies ready
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                {unlocked30
                  ? "Pick your energy and roll for a quick win or deep High-HP cookie"
                  : "Starting with quick 15m Low-HP cookies to build momentum"}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* HERO: Centered Vintage Split-Flap Clock Inside Apple Progress Ring */}
      <div className="relative mt-2 flex h-[310px] w-[310px] items-center justify-center rounded-full border border-black/[0.05] bg-white shadow-[0_18px_52px_-16px_rgba(0,0,0,0.1)] sm:h-[330px] sm:w-[330px]">
        <svg viewBox="0 0 320 320" className="absolute inset-0 h-full w-full">
          <circle cx="160" cy="160" r={radius} fill="none" stroke="#F2F2F7" strokeWidth="8" />
          <motion.circle
            cx="160"
            cy="160"
            r={radius}
            fill="none"
            stroke={
              rolling
                ? "#FF9500"
                : running
                  ? "#0071E3"
                  : selected?.hpTier === "high"
                    ? "#FF3B30"
                    : selected?.thought.domain === "personal"
                      ? "#AF52DE"
                      : "#1D1D1F"
            }
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circ}
            animate={{ strokeDashoffset: circ * (1 - (rolling ? 0.25 : pct)) }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            transform="rotate(-90 160 160)"
          />
        </svg>

        <div className="relative z-10 flex flex-col items-center">
          <div className="flex items-center gap-1.5">
            <SplitFlapDigit value={displayDigits[0]} rolling={rolling} />
            <SplitFlapDigit value={displayDigits[1]} rolling={rolling} />
            <div className="flex flex-col gap-2 px-0.5">
              <span
                className={`h-2 w-2 rounded-full transition-colors ${
                  running ? "animate-pulse bg-apple-blue" : "bg-ink-tertiary/60"
                }`}
              />
              <span
                className={`h-2 w-2 rounded-full transition-colors ${
                  running ? "animate-pulse bg-apple-blue" : "bg-ink-tertiary/60"
                }`}
              />
            </div>
            <SplitFlapDigit value={displayDigits[2]} rolling={rolling} />
            <SplitFlapDigit value={displayDigits[3]} rolling={rolling} />
          </div>

          <span className="mt-3 text-[11px] font-medium uppercase tracking-[0.12em] text-ink-tertiary">
            {rolling
              ? "Rolling"
              : running
                ? "Cookie in progress"
                : selected
                  ? `${selected.durationMin}m · ${selected.hpLabel}`
                  : "Dopamine Cookie"}
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.94 }}
          onClick={rollDice}
          disabled={unlockedPool.length === 0 || rolling}
          className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-5 py-3 text-sm font-medium text-ink-primary shadow-apple-sm hover:bg-subtle disabled:opacity-40 transition"
        >
          <motion.span
            animate={rolling ? { rotate: 720 } : { rotate: 0 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex"
          >
            <Dices className="h-4 w-4 text-apple-blue" />
          </motion.span>
          {selected ? "Re-roll" : "Roll the Dice"}
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => setRunning((r) => !r)}
          disabled={!selected || rolling}
          className="inline-flex items-center gap-2 rounded-full bg-apple-blue px-6 py-3 text-sm font-medium text-white shadow-[0_8px_24px_-6px_rgba(0,113,227,0.45)] hover:bg-apple-blueHover disabled:bg-black/10 disabled:text-ink-tertiary disabled:shadow-none transition"
        >
          {running ? (
            <Pause className="h-4 w-4 fill-current" />
          ) : (
            <Play className="h-4 w-4 fill-current" />
          )}
          {running ? "Pause" : "Start"}
        </motion.button>
      </div>

      {selected && !rolling && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => handleFinish(selected)}
            className="inline-flex items-center gap-1.5 rounded-full bg-apple-green/12 px-3.5 py-1.5 text-xs font-semibold text-[#248A3D] hover:bg-apple-green/20 transition"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
            Eat Cookie (+{selected.xp} XP)
          </motion.button>
          <button
            type="button"
            onClick={() =>
              onDownloadIcs(selected.thought, selected.title, selected.durationMin)
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink-primary transition"
          >
            <Calendar className="h-3.5 w-3.5" />
            Invite .ics
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setSecondsLeft(selected.durationMin * 60);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-subtle p-1.5 text-ink-secondary hover:text-ink-primary transition"
            title="Reset timer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </motion.section>
  );
}
