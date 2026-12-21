import type { EnergyLevel, MicroTask } from "../types";

export const UNLOCK_30M_THRESHOLD = 2; // Complete 2 cookies to unlock 30m High-HP cookies

export function getCookieMeta(mt: MicroTask): {
  hpTier: EnergyLevel;
  xp: number;
  hpBonus: number;
  label: string;
} {
  const hpTier: EnergyLevel =
    mt.hp_tier ||
    (mt.duration_min === 30 && mt.energy === "high"
      ? "high"
      : mt.energy === "low"
        ? "low"
        : "medium");

  const xp = mt.xp ?? (hpTier === "high" ? 90 : hpTier === "medium" ? 45 : 25);
  const hpBonus = hpTier === "high" ? 30 : hpTier === "medium" ? 15 : 10;
  const label = hpTier === "high" ? "High HP" : hpTier === "medium" ? "Med HP" : "Low HP";
  return { hpTier, xp, hpBonus, label };
}

export function is30mUnlocked(cookiesCompleted: number): boolean {
  return cookiesCompleted >= UNLOCK_30M_THRESHOLD;
}
