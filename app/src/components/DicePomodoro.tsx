import { useEffect, useMemo, useState } from "react";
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
} from "lucide-react";
import type { EnergyLevel, Thought, UserPreferences } from "../types";
import { isWithinWorkHours } from "../lib/ics";

interface DicePomodoroProps {
  thoughts: Thought[];
  prefs: UserPreferences;
  initialPick?: { thoughtId: string; taskId?: string } | null;
  onCompleteSprint: (thoughtId: string, taskId: string, durationMin: 15 | 30) => void;
  onDownloadIcs: (thought: Thought, title?: string, durationMin?: number) => void;
}

interface SprintCandidate {
  thought: Thought;
  taskId: string;
  title: string;
  durationMin: 15 | 30;
  energy: EnergyLevel;
}

const CONFETTI_COLORS = ["#0071E3", "#34C759", "#FF9500", "#AF52DE", "#FF3B30", "#5856D6"];

export function DicePomodoro({
  thoughts,
  prefs,
  initialPick,
  onCompleteSprint,
  onDownloadIcs,
}: DicePomodoroProps) {
  const [energy, setEnergy] = useState<EnergyLevel>("medium");
  const [timeSlot, setTimeSlot] = useState<15 | 30>(
    prefs.life_profile.default_sprint_min || 30
  );
  const [rolling, setRolling] = useState(false);
  const [selected, setSelected] = useState<SprintCandidate | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(timeSlot * 60);
  const [running, setRunning] = useState(false);
  const [celebrating, setCelebrating] = useState(false);

  const inWorkHours = isWithinWorkHours(prefs);

  const pool = useMemo<SprintCandidate[]>(() => {
    const items: SprintCandidate[] = [];
    for (const t of thoughts) {
      for (const mt of t.micro_tasks || []) {
        if (!mt.done) {
          items.push({
            thought: t,
            taskId: mt.id,
            title: mt.title,
            durationMin: mt.duration_min,
            energy: mt.energy,
          });
        }
      }
    }
    return items;
  }, [thoughts]);

  useEffect(() => {
    if (!initialPick) return;
    const match = pool.find(
      (c) =>
        c.thought.id === initialPick.thoughtId &&
        (!initialPick.taskId || c.taskId === initialPick.taskId)
    );
    if (match) {
      setSelected(match);
      setSecondsLeft(match.durationMin * 60);
      setRunning(false);
    }
  }, [initialPick, pool]);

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

  const rollDice = () => {
    if (pool.length === 0 || rolling) return;
    setRolling(true);
    setRunning(false);
    setCelebrating(false);

    const energyRank: Record<EnergyLevel, number> = { low: 1, medium: 2, high: 3 };
    let filtered = pool.filter(
      (c) => c.durationMin <= timeSlot && energyRank[c.energy] <= energyRank[energy]
    );
    if (filtered.length === 0) filtered = pool.filter((c) => c.durationMin <= timeSlot);
    if (filtered.length === 0) filtered = pool;

    const preferred = filtered.filter((c) =>
      inWorkHours ? c.thought.domain === "work" : c.thought.domain !== "work"
    );
    const rollPool = preferred.length > 0 && Math.random() < 0.72 ? preferred : filtered;
    const others = rollPool.filter((c) => c.taskId !== selected?.taskId);
    const finalPool = others.length > 0 ? others : rollPool;
    const winner = finalPool[Math.floor(Math.random() * finalPool.length)];

    window.setTimeout(() => {
      setSelected(winner);
      setSecondsLeft(winner.durationMin * 60);
      setRolling(false);
    }, 520);
  };

  const handleFinish = (item: SprintCandidate) => {
    setRunning(false);
    setCelebrating(true);
    onCompleteSprint(item.thought.id, item.taskId, item.durationMin);
    window.setTimeout(() => setCelebrating(false), 2600);
  };

  const totalSec = (selected?.durationMin || timeSlot) * 60;
  const pct = 1 - secondsLeft / Math.max(1, totalSec);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const radius = 104;
  const circ = 2 * Math.PI * radius;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ opacity: { duration: 0.25 }, y: { type: "spring", stiffness: 280, damping: 26 } }}
      className="relative mx-auto flex max-w-md flex-col items-center pt-5 pb-6 sm:pt-8"
    >
      {/* Celebration Confetti Burst */}
      <AnimatePresence>
        {celebrating && (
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
              Sprint complete · +50 XP
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Compact Top Filter Pills */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <div className="inline-flex items-center gap-0.5 rounded-full bg-subtle p-1">
          {([15, 30] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setTimeSlot(m);
                if (!running && !selected) setSecondsLeft(m * 60);
              }}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition ${
                timeSlot === m ? "bg-white text-ink-primary shadow-sm" : "text-ink-secondary"
              }`}
            >
              <Clock className="h-3 w-3" />
              {m}m
            </button>
          ))}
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

      {/* Subtle Schedule Context Pill */}
      <p className="mt-3 text-xs text-ink-tertiary">
        {inWorkHours ? "Work hours" : "Personal time"} · {prefs.work_start}–{prefs.work_end}
      </p>

      {/* Active / Rolled Sprint Label Above Timer */}
      <div className="mt-4 min-h-[72px] w-full text-center px-2">
        <AnimatePresence mode="wait">
          {selected ? (
            <motion.div
              key={selected.taskId}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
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
              <h2 className="mt-2 text-xl font-semibold leading-snug tracking-[-0.02em] text-ink-primary">
                {selected.title}
              </h2>
            </motion.div>
          ) : (
            <motion.div
              key="empty-roll"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pt-2"
            >
              <p className="text-lg font-medium text-ink-primary">Ready when you are</p>
              <p className="mt-1 text-xs text-ink-secondary">
                {pool.length} sprints in queue — roll to pick one
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* HERO: Dead-Center Large Circular Pomodoro Timer */}
      <div className="relative mt-2 flex h-[256px] w-[256px] items-center justify-center rounded-full bg-white shadow-[0_14px_48px_-12px_rgba(0,0,0,0.09)] border border-black/[0.04]">
        <svg viewBox="0 0 240 240" className="h-full w-full">
          <circle cx="120" cy="120" r={radius} fill="none" stroke="#F2F2F7" strokeWidth="10" />
          <motion.circle
            cx="120"
            cy="120"
            r={radius}
            fill="none"
            stroke={
              running
                ? "#0071E3"
                : selected?.thought.domain === "personal"
                  ? "#AF52DE"
                  : "#1D1D1F"
            }
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circ}
            animate={{ strokeDashoffset: circ * (1 - pct) }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            transform="rotate(-90 120 120)"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[54px] font-semibold leading-none tabular-nums tracking-[-0.04em] text-ink-primary">
            {mm}:{ss}
          </span>
          <span className="mt-2 text-xs font-medium text-ink-tertiary">
            {running ? "Focus session" : selected ? `${selected.durationMin}m · ${selected.energy}` : "Pomodoro"}
          </span>
        </div>
      </div>

      {/* Thumb-Friendly Controls Centered Below Timer */}
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.94 }}
          onClick={rollDice}
          disabled={pool.length === 0 || rolling}
          className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-medium text-ink-primary border border-black/[0.08] shadow-apple-sm hover:bg-subtle disabled:opacity-40 transition"
        >
          <motion.span
            animate={rolling ? { rotate: 360 } : { rotate: 0 }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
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
          disabled={!selected}
          className="inline-flex items-center gap-2 rounded-full bg-apple-blue px-6 py-3 text-sm font-medium text-white shadow-[0_8px_24px_-6px_rgba(0,113,227,0.45)] hover:bg-apple-blueHover disabled:bg-black/10 disabled:text-ink-tertiary disabled:shadow-none transition"
        >
          {running ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
          {running ? "Pause" : "Start"}
        </motion.button>
      </div>

      {/* Quiet Utility Actions */}
      {selected && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => handleFinish(selected)}
            className="inline-flex items-center gap-1.5 rounded-full bg-apple-green/12 px-3.5 py-1.5 text-xs font-semibold text-[#248A3D] hover:bg-apple-green/20 transition"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
            Complete (+50 XP)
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
