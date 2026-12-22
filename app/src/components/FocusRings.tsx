import { motion } from "framer-motion";
import { Flame, Sparkles, Dices, Heart, Check } from "lucide-react";
import type { GamificationStats, UserPreferences } from "../types";

interface FocusRingsProps {
  stats: GamificationStats;
  prefs: UserPreferences;
  onOpenCalibrate: () => void;
  onOpenDice: () => void;
}

function Ring({
  radius,
  stroke,
  progress,
  color,
  track,
}: {
  radius: number;
  stroke: number;
  progress: number;
  color: string;
  track: string;
}) {
  const clamped = Math.min(1, Math.max(0.04, progress));
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped);

  return (
    <g>
      <circle cx="46" cy="46" r={radius} fill="none" stroke={track} strokeWidth={stroke} />
      <motion.circle
        cx="46"
        cy="46"
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        initial={{ strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: dashOffset }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        transform="rotate(-90 46 46)"
      />
    </g>
  );
}

export function FocusRings({
  stats,
  prefs,
  onOpenCalibrate,
  onOpenDice,
}: FocusRingsProps) {
  const capturePct = stats.today_captures / Math.max(1, prefs.daily_capture_goal);
  const focusPct = stats.today_focus_min / Math.max(1, prefs.daily_focus_goal_min);
  const shippedPct = stats.today_shipped / Math.max(1, prefs.daily_shipped_goal);
  const captureGoalMet = stats.today_captures >= prefs.daily_capture_goal;
  const level = Math.floor(stats.xp / 250) + 1;

  return (
    <div className="apple-card mx-auto mt-2 flex max-w-3xl flex-col items-center justify-between gap-4 rounded-[24px] px-5 py-4 sm:flex-row sm:px-6">
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 92 92" className="h-[72px] w-[72px] shrink-0" aria-label="Daily Focus Rings">
          <Ring
            radius={38}
            stroke={7}
            progress={capturePct}
            color="#FF9500"
            track="rgba(255, 149, 0, 0.14)"
          />
          <Ring
            radius={28}
            stroke={7}
            progress={focusPct}
            color="#34C759"
            track="rgba(52, 199, 89, 0.14)"
          />
          <Ring
            radius={18}
            stroke={7}
            progress={shippedPct}
            color="#0071E3"
            track="rgba(0, 113, 227, 0.14)"
          />
        </svg>

        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink-primary">
              <span className="h-2 w-2 rounded-full bg-apple-orange" />
              Capture{" "}
              <span className="inline-flex items-center gap-1 tabular-nums text-ink-secondary">
                {stats.today_captures}/{prefs.daily_capture_goal}
                {captureGoalMet && (
                  <span
                    className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-apple-green/15 text-[#248A3D]"
                    title="Daily capture goal reached"
                  >
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                )}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-ink-primary">
              <span className="h-2 w-2 rounded-full bg-apple-green" />
              Focus{" "}
              <span className="tabular-nums text-ink-secondary">
                {stats.today_focus_min}/{prefs.daily_focus_goal_min}m
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-ink-primary">
              <span className="h-2 w-2 rounded-full bg-apple-blue" />
              Cookies{" "}
              <span className="tabular-nums text-ink-secondary">
                {stats.today_shipped}/{prefs.daily_shipped_goal}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
            <span className="inline-flex items-center gap-1 font-semibold text-[#D70015]">
              <Heart className="h-3.5 w-3.5 fill-current" />
              {stats.hp} HP
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1 font-semibold text-ink-primary">
              <Flame className="h-3.5 w-3.5 text-apple-orange" />
              {stats.streak_days}d streak
            </span>
            <span>·</span>
            <span className="tabular-nums">
              Lv.{level} ({stats.xp} XP)
            </span>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenCalibrate}
          className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3.5 py-1.5 text-xs font-medium text-ink-primary hover:bg-black/[0.07] transition"
        >
          <Sparkles className="h-3.5 w-3.5 text-apple-purple" />
          Structure Life
        </button>

        <button
          type="button"
          onClick={onOpenDice}
          className="inline-flex items-center gap-1.5 rounded-full bg-ink-primary px-3.5 py-1.5 text-xs font-medium text-white hover:bg-ink-body transition"
        >
          <Dices className="h-3.5 w-3.5" />
          Cookies
        </button>
      </div>
    </div>
  );
}
