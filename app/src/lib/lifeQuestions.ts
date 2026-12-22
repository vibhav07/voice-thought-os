import type { LifeProfile, Thought, UserPreferences } from "../types";

export interface LifeQuestionCard {
  id: string;
  kind: "core" | "adaptive";
  profileField?: keyof Omit<LifeProfile, "refinements" | "default_sprint_min">;
  kicker: string;
  question: string;
  subtitle: string;
  options: string[];
  placeholder: string;
  hpReward: number;
  sourceProject?: string;
}

export const LIFE_QUESTION_HP_REWARD = 5;

export const CORE_LIFE_QUESTIONS: LifeQuestionCard[] = [
  {
    id: "primary_role",
    kind: "core",
    profileField: "primary_role",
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
    hpReward: LIFE_QUESTION_HP_REWARD,
  },
  {
    id: "personal_focus",
    kind: "core",
    profileField: "personal_focus",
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
    hpReward: LIFE_QUESTION_HP_REWARD,
  },
  {
    id: "peak_energy_window",
    kind: "core",
    profileField: "peak_energy_window",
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
    hpReward: LIFE_QUESTION_HP_REWARD,
  },
  {
    id: "focus_blocker",
    kind: "core",
    profileField: "focus_blocker",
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
    hpReward: LIFE_QUESTION_HP_REWARD,
  },
  {
    id: "nudge_style",
    kind: "core",
    profileField: "nudge_style",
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
    hpReward: LIFE_QUESTION_HP_REWARD,
  },
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/**
 * Builds the live queue of Structure Your Life cards:
 * - Unanswered core calibration questions (if not yet calibrated)
 * - Adaptive follow-up questions generated from the user's captured thoughts,
 *   projects, deadlines, work/personal mix, and open Dopamine Cookies.
 */
export function buildLifeQuestionQueue(
  thoughts: Thought[],
  prefs: UserPreferences
): LifeQuestionCard[] {
  const answered = prefs.life_profile.refinements || {};
  const queue: LifeQuestionCard[] = [];

  if (!prefs.calibrated) {
    for (const core of CORE_LIFE_QUESTIONS) {
      if (!answered[core.id]) {
        queue.push(core);
      }
    }
  }

  // Group thoughts by project_name / project_tag
  const projectCounts = new Map<string, number>();
  const projectOpenCookies = new Map<string, number>();
  let workCount = 0;
  let personalCount = 0;

  for (const t of thoughts) {
    if (t.domain === "work") workCount += 1;
    else personalCount += 1;

    const proj = (t.project_name || t.project_tag || "").trim();
    if (!proj) continue;
    projectCounts.set(proj, (projectCounts.get(proj) || 0) + 1);
    const open = (t.micro_tasks || []).filter((mt) => !mt.done).length;
    projectOpenCookies.set(proj, (projectOpenCookies.get(proj) || 0) + open);
  }

  const sortedProjects = Array.from(projectCounts.entries()).sort((a, b) => b[1] - a[1]);

  // 1. Active Project Priority / Cadence (top 3 most active projects)
  for (const [projectName, count] of sortedProjects.slice(0, 3)) {
    const slug = slugify(projectName);
    if (!slug) continue;
    const id = `proj-priority-${slug}`;
    if (answered[id]) continue;
    queue.push({
      id,
      kind: "adaptive",
      kicker: `Project · ${projectName}`,
      question: `How should ThoughtOS prioritize "${projectName}"?`,
      subtitle: `You've captured ${count} item${count === 1 ? "" : "s"} here — this tunes your daily Dopamine Cookies.`,
      options: [
        "Top priority this week",
        "Steady 15m/day pace",
        "Weekends & off-hours",
        "Low-pressure backlog",
      ],
      placeholder: `Or share your goal for ${projectName}…`,
      hpReward: LIFE_QUESTION_HP_REWARD,
      sourceProject: projectName,
    });
  }

  // 2. Deadline Strategy (up to 2 most recent thoughts with a non-null due_date)
  const withDue = thoughts.filter((t) => Boolean(t.due_date && t.due_date.trim()));
  for (const t of withDue.slice(0, 2)) {
    const id = `due-plan-${t.id}`;
    if (answered[id]) continue;
    queue.push({
      id,
      kind: "adaptive",
      kicker: "Deadline Check",
      question: `"${t.title}" is due ${t.due_date}. How should we pace it?`,
      subtitle: "Helps schedule reminders and calendar blocks before the deadline.",
      options: [
        "Daily 15m cookie until done",
        "Block a 30m slot this week",
        "Remind me 48h before",
        "Keep it flexible",
      ],
      placeholder: "Or say how you want to tackle this deadline…",
      hpReward: LIFE_QUESTION_HP_REWARD,
      sourceProject: t.project_name || t.project_tag,
    });
  }

  // 3. Work vs. Personal Balance
  if (workCount >= 1 && personalCount >= 1) {
    const id = "domain-balance-v1";
    if (!answered[id]) {
      queue.push({
        id,
        kind: "adaptive",
        kicker: "Life Balance",
        question: `You have ${workCount} work & ${personalCount} personal ideas. How should we mix your day?`,
        subtitle: "Guides Roll the Dice when picking your next Dopamine Cookie.",
        options: [
          "Work first, personal after hours",
          "Slip 1 personal win into midday",
          "Knock out personal admin first",
          "Let Roll the Dice decide",
        ],
        placeholder: "Or describe your ideal work/life rhythm…",
        hpReward: LIFE_QUESTION_HP_REWARD,
      });
    }
  }

  // 4. Open Cookie Overload (projects with >= 3 undone micro_tasks)
  const overloaded = Array.from(projectOpenCookies.entries())
    .filter(([, openCount]) => openCount >= 3)
    .sort((a, b) => b[1] - a[1]);

  for (const [projectName, openCount] of overloaded) {
    const slug = slugify(projectName);
    if (!slug) continue;
    const id = `overload-${slug}`;
    if (answered[id]) continue;
    queue.push({
      id,
      kind: "adaptive",
      kicker: "Focus Triage",
      question: `"${projectName}" has ${openCount} open cookies. How do you want to tackle it?`,
      subtitle: "Prevents overwhelm by tuning which cookie shows up first.",
      options: [
        "Easiest 15m win first",
        "Batch 2 cookies back-to-back",
        "Trim to top 2 essentials",
        "Save for peak energy hours",
      ],
      placeholder: "Or say which step should come first…",
      hpReward: LIFE_QUESTION_HP_REWARD,
      sourceProject: projectName,
    });
    break;
  }

  return queue;
}
