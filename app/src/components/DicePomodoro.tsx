import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Dices, Play, Pause, RotateCcw, CheckCircle2, Calendar, Zap, Clock } from "lucide-react";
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
  const [timeSlot, setTimeSlot] = useState<15 | 30>(prefs.life_profile.default_sprint_min || 30);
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
      (c) => c.thought.id === initialPick.thoughtId && (!initialPick.taskId || c.taskId === initialPick.taskId)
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

    // Filter smartly by time, energy, and current schedule (work vs off hours)
    const energyRank: Record<EnergyLevel, number> = { low: 1, medium: 2, high: 3 };
    let filtered = pool.filter(
      (c) => c.durationMin <= timeSlot && energyRank[c.energy] <= energyRank[energy]
    );
    if (filtered.length === 0) filtered = pool.filter((c) => c.durationMin <= timeSlot);
    if (filtered.length === 0) filtered = pool;

    // Slight schedule bias toward work during work hours and personal during off-time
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
  const circ = 2 * Math.PI * 84;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto max-w-4xl pt-8"
    >
      {/* Celebration Confetti Burst */}
      <AnimatePresence>
        {celebrating && (
          <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
            {Array.from({ length: 28 }).map((_, i) => {
              const angle = (i / 28) * Math.PI * 2;
              const dist = 120 + (i % 5) * 48;
              return (
                <motion.span
                  key={i}
                  initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                  animate={{
                    x: Math.cos(angle) * dist,
                    y: Math.sin(angle) * dist - 40,
                    scale: [0, 1.2, 0.8],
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
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              className="rounded-full bg-ink-primary px-6 py-3 text-sm font-semibold text-white shadow-apple-lg"
            >
              Sprint complete · +50 XP
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="mb-8 text-center">
        <h2 className="text-3xl font-semibold tracking-[-0.03em] text-ink-primary sm:text-4xl">
          Not sure what’s next?
        </h2>
        <p className="mt-2 text-sm text-ink-secondary">
          Pick your energy and free time —{" "}
          <strong className="font-medium text-ink-primary">
            {inWorkHours ? "Inside work hours" : "Personal off-time"}
          </strong>{" "}
          ({prefs.work_start}–{prefs.work_end}). Let the dice choose one focused Pomodoro sprint.
        </p>
      </div>

      {/* Controls */}
      <div className="apple-card mb-6 flex flex-col items-center justify-between gap-4 rounded-[24px] p-5 sm:flex-row sm:px-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5 rounded-full bg-subtle p-1">
            {([15, 30] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setTimeSlot(m);
                  if (!running && !selected) setSecondsLeft(m * 60);
                }}
                className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  timeSlot === m ? "bg-white text-ink-primary shadow-sm" : "text-ink-secondary"
                }`}
              >
                <Clock className="h-3 w-3" />
                {m} min
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 rounded-full bg-subtle p-1">
            {(["low", "medium", "high"] as EnergyLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setEnergy(lvl)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium capitalize transition ${
                  energy === lvl ? "bg-white text-ink-primary shadow-sm" : "text-ink-secondary"
                }`}
              >
                <Zap className="h-3 w-3" />
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.94 }}
          onClick={rollDice}
          disabled={pool.length === 0 || rolling}
          className="inline-flex items-center gap-2 rounded-full bg-apple-blue px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-apple-blueHover disabled:opacity-40 transition"
        >
          <motion.span
            animate={rolling ? { rotate: 360 } : { rotate: 0 }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
            className="inline-flex"
          >
            <Dices className="h-4 w-4" />
          </motion.span>
          {selected ? "Re-roll Dice" : "Roll the Dice"}
        </motion.button>
      </div>

      {/* Active Sprint + Pomodoro Ring */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="apple-card flex flex-col justify-between rounded-[28px] p-7">
          {selected ? (
            <>
              <div>
                <div className="flex items-center gap-2 text-xs font-medium">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      selected.thought.domain === "work" ? "bg-apple-blue" : "bg-apple-purple"
                    }`}
                  />
                  <span className="text-ink-primary">
                    {selected.thought.domain === "work" ? "Work" : "Personal"}
                  </span>
                  <span className="text-ink-tertiary">·</span>
                  <span className="text-ink-secondary">
                    {selected.thought.project_name || selected.thought.project_tag}
                  </span>
                </div>
                <h3 className="mt-4 text-2xl font-semibold leading-snug tracking-[-0.02em] text-ink-primary">
                  {selected.title}
                </h3>
                <p className="mt-2 text-sm text-ink-secondary">
                  Part of <strong>{selected.thought.title}</strong>
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-full bg-subtle px-3 py-1 text-xs font-medium text-ink-primary">
                    {selected.durationMin} min sprint
                  </span>
                  <span className="rounded-full bg-subtle px-3 py-1 text-xs font-medium capitalize text-ink-secondary">
                    {selected.energy} energy
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-2 border-t border-black/[0.05] pt-5">
                <button
                  type="button"
                  onClick={() => handleFinish(selected)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-apple-green px-4 py-2 text-xs font-semibold text-white hover:brightness-95 transition"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Complete Sprint (+50 XP)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onDownloadIcs(selected.thought, selected.title, selected.durationMin)
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-4 py-2 text-xs font-medium text-ink-primary hover:bg-black/[0.07] transition"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  Book .ics
                </button>
              </div>
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center">
              <Dices className="h-10 w-10 text-ink-tertiary" strokeWidth={1.5} />
              <p className="mt-3 text-base font-medium text-ink-primary">
                {pool.length} micro-sprints ready
              </p>
              <p className="mt-1 max-w-xs text-xs text-ink-secondary">
                Roll the dice to pick one focused {timeSlot}-minute task matched to your {energy} energy level.
              </p>
            </div>
          )}
        </div>

        {/* Circular Pomodoro Timer */}
        <div className="apple-card flex flex-col items-center justify-center rounded-[28px] p-7">
          <div className="relative h-52 w-52">
            <svg viewBox="0 0 200 200" className="h-full w-full">
              <circle cx="100" cy="100" r="84" fill="none" stroke="#F5F5F7" strokeWidth="10" />
              <motion.circle
                cx="100"
                cy="100"
                r="84"
                fill="none"
                stroke={running ? "#0071E3" : "#1D1D1F"}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circ}
                animate={{ strokeDashoffset: circ * (1 - pct) }}
                transition={{ duration: 0.4 }}
                transform="rotate(-90 100 100)"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-semibold tabular-nums tracking-[-0.03em] text-ink-primary">
                {mm}:{ss}
              </span>
              <span className="mt-1 text-xs font-medium text-ink-tertiary">
                {running ? "Focus session" : "Pomodoro ready"}
              </span>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              disabled={!selected}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink-primary px-5 py-2 text-xs font-medium text-white hover:bg-ink-body disabled:opacity-40 transition"
            >
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {running ? "Pause" : "Start Timer"}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft((selected?.durationMin || timeSlot) * 60);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-subtle px-3.5 py-2 text-xs font-medium text-ink-secondary hover:text-ink-primary transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
