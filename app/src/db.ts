import Dexie, { type Table } from "dexie";
import type { GamificationStats, RawTranscript, Thought, UserPreferences } from "./types";

export class ThoughtOSDatabase extends Dexie {
  thoughts!: Table<Thought, string>;
  preferences!: Table<UserPreferences, string>;
  gamification!: Table<GamificationStats, string>;
  recordings!: Table<RawTranscript, string>;

  constructor(dbName: string) {
    super(dbName);
    this.version(1).stores({
      thoughts: "id, intent, project_tag, created_at, confidence",
    });
    this.version(2).stores({
      thoughts: "id, intent, domain, project_name, project_tag, created_at, confidence",
      preferences: "id",
      gamification: "id",
    });
    this.version(3).stores({
      thoughts: "id, intent, domain, project_name, project_tag, recording_id, created_at, confidence",
      preferences: "id",
      gamification: "id",
      recordings: "id, created_at",
    });
  }
}

const dbCache = new Map<string, ThoughtOSDatabase>();

/**
 * Returns an isolated IndexedDB vault scoped strictly to the given userId.
 */
export function getUserDb(userId: string): ThoughtOSDatabase {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const dbName = safeId === "demo" ? "voice-thought-os-db" : `voice-thought-os-user-${safeId}`;
  const existing = dbCache.get(dbName);
  if (existing) return existing;
  const instance = new ThoughtOSDatabase(dbName);
  dbCache.set(dbName, instance);
  return instance;
}

export const db = getUserDb("demo");

export function createFreshGamification(): GamificationStats {
  return {
    id: "default",
    last_active_date: new Date().toISOString().slice(0, 10),
    streak_days: 1,
    xp: 0,
    hp: 50,
    cookies_completed: 0,
    today_captures: 0,
    today_focus_min: 0,
    today_shipped: 0,
  };
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  id: "default",
  work_start: "09:00",
  work_end: "18:00",
  off_time_note: "18:30–20:30 family & gym",
  blocked_times: "12:30–13:30 lunch, Wed 15:00–16:00 team sync",
  google_email: "",
  outlook_email: "",
  daily_capture_goal: 5,
  daily_focus_goal_min: 60,
  daily_shipped_goal: 3,
  life_profile: {
    primary_role: "Product Manager",
    personal_focus: "US Visa, Reading & Health",
    peak_energy_window: "09:30–12:00",
    default_sprint_min: 15,
    focus_blocker: "Too many small tasks competing at once",
  },
  calibrated: false,
};

export const DEFAULT_GAMIFICATION: GamificationStats = {
  id: "default",
  last_active_date: new Date().toISOString().slice(0, 10),
  streak_days: 4,
  xp: 280,
  hp: 120,
  cookies_completed: 1,
  today_captures: 3,
  today_focus_min: 15,
  today_shipped: 1,
};

export const FALLBACK_DEMO_THOUGHTS: Thought[] = [
  {
    id: "demo-1",
    created_at: "2026-12-21T09:15:00.000Z",
    raw_transcript:
      "I need to file for my US visa renewal — raise the request on the travel portal, gather passport and DS-160 documents, schedule the biometrics slot, and prep interview notes.",
    intent: "reminder",
    domain: "personal",
    project_name: "US Visa Application",
    title: "File US Visa Renewal & Gather Docs",
    project_tag: "us-visa",
    summary:
      "End-to-end US visa renewal plan broken into four focused sprints: portal request, DS-160 & document checklist, biometrics booking, and interview prep.",
    action_items: [
      "Raise visa renewal request on the portal",
      "Gather passport photos and fill DS-160 draft",
      "Schedule biometrics appointment slot",
    ],
    micro_tasks: [
      { id: "mt-visa-1", title: "Raise visa request on travel portal", duration_min: 15, energy: "low", done: false },
      { id: "mt-visa-2", title: "Collect passport, prior visa & photo specs", duration_min: 15, energy: "low", done: false },
      { id: "mt-visa-3", title: "Complete DS-160 online form sections", duration_min: 30, energy: "high", done: false },
      { id: "mt-visa-4", title: "Book biometrics slot & send Outlook .ics block", duration_min: 15, energy: "medium", done: false },
    ],
    related_tags: ["travel", "admin", "documents"],
    due_date: "next Thursday at 3 PM",
    mermaid_or_chart_data: null,
    confidence: 0.96,
    provider: "demo",
  },
  {
    id: "demo-2",
    created_at: "2026-12-21T10:42:00.000Z",
    raw_transcript:
      "Plot a bar chart of our weekly voice capture funnel: 420 impressions, 185 landing visits, 94 PWA installs, 62 first captures, and 38 retained week-2 users.",
    intent: "chart",
    domain: "work",
    project_name: "Q1 Product Roadmap",
    title: "Weekly Voice Capture Funnel",
    project_tag: "growth-analytics",
    summary:
      "Visualized 5-stage activation funnel from impressions (420) down to Week-2 retained users (38, 9.0% end-to-end conversion).",
    action_items: [
      "Investigate drop-off between PWA installs (94) and first captures (62)",
      "Add 1-click Demo Mode simulation on first launch",
    ],
    micro_tasks: [
      { id: "mt-fun-1", title: "Audit install-to-first-capture friction steps", duration_min: 30, energy: "high", done: false },
      { id: "mt-fun-2", title: "Draft 2 onboarding copy tweaks for test", duration_min: 15, energy: "medium", done: false },
    ],
    related_tags: ["growth", "metrics", "onboarding"],
    due_date: null,
    mermaid_or_chart_data: {
      type: "bar",
      title: "Weekly Voice Capture Funnel",
      x_label: "Stage",
      y_label: "Users",
      data: [
        { label: "Impressions", value: 420 },
        { label: "Visits", value: 185 },
        { label: "Installs", value: 94 },
        { label: "1st Capture", value: 62 },
        { label: "W2 Retained", value: 38 },
      ],
    },
    confidence: 0.97,
    provider: "demo",
  },
  {
    id: "demo-3",
    created_at: "2026-12-21T12:10:00.000Z",
    raw_transcript:
      "Wait, crazy idea for the commute app: what if voice notes auto-detect whether you're walking or driving, then bundle all your ideas into a 2-minute audio digest every Sunday evening?",
    intent: "idea",
    domain: "personal",
    project_name: "ThoughtOS Product Ideas",
    title: "Sunday Audio Digest for Commute Notes",
    project_tag: "voice-os",
    summary:
      "Context-aware capture that adapts to walking/driving states and synthesizes the week's voice ideas into a concise 2-minute Sunday audio briefing.",
    action_items: [
      "Prototype weekly digest summarization prompt",
      "Explore Web Speech + TTS playback pipeline for zero-cost audio briefing",
    ],
    micro_tasks: [
      { id: "mt-dig-1", title: "Sketch Sunday digest summary prompt format", duration_min: 15, energy: "medium", done: false },
      { id: "mt-dig-2", title: "Test browser speechSynthesis playback pacing", duration_min: 30, energy: "medium", done: false },
    ],
    related_tags: ["audio", "ai-product", "commute"],
    due_date: null,
    mermaid_or_chart_data: null,
    confidence: 0.93,
    provider: "demo",
  },
  {
    id: "demo-4",
    created_at: "2026-12-21T14:05:00.000Z",
    raw_transcript:
      "Draw a workflow diagram for the zero-cost voice routing pipeline: mic captures speech, Web Speech transcribes it, router checks confidence score, above 0.75 auto-saves to Markdown vault, below 0.75 flags for manual review.",
    intent: "chart",
    domain: "work",
    project_name: "Architecture & Evals",
    title: "Voice Routing & Confidence Gate Flow",
    project_tag: "architecture",
    summary:
      "Mermaid flowchart mapping voice capture through Web Speech transcription and the 0.75 confidence gate into auto-sync or human review.",
    action_items: [
      "Validate 0.75 confidence threshold against the 25-utterance golden eval set",
    ],
    micro_tasks: [
      { id: "mt-arc-1", title: "Review false positives below 0.75 confidence", duration_min: 15, energy: "medium", done: false },
    ],
    related_tags: ["architecture", "evals", "ai-product"],
    due_date: null,
    mermaid_or_chart_data: {
      type: "mermaid",
      title: "Confidence-Gated Routing Pipeline",
      mermaid: `flowchart LR
  A[Mic Capture] --> B[Web Speech API]
  B --> C[LLM Intent Router]
  C --> D{Confidence >= 0.75?}
  D -->|Yes| E[Local Markdown Vault]
  D -->|No| F[Manual Review Queue]
  E --> G[Optional Google Sync]`,
    },
    confidence: 0.95,
    provider: "demo",
  },
  {
    id: "demo-5",
    created_at: "2026-12-21T15:30:00.000Z",
    raw_transcript:
      "Meeting note from design sync with Maya and Arun: agreed on Apple-minimalist light surfaces, keep capture under 1 tap on mobile, and defer multi-user workspaces to v3.",
    intent: "note",
    domain: "work",
    project_name: "Q1 Product Roadmap",
    title: "Design Sync: Clean 1-Tap Mobile Capture",
    project_tag: "design-system",
    summary:
      "Team aligned on crisp Apple-inspired light UI, 1-tap mobile capture target, and pushing multi-user collaboration to v3.",
    action_items: [
      "Finalize segmented filter control and Focus Ring layout",
      "Document v3 multi-user deferral in roadmap",
    ],
    micro_tasks: [
      { id: "mt-des-1", title: "Send summary notes to Maya & Arun", duration_min: 15, energy: "low", done: false },
      { id: "mt-des-2", title: "Update roadmap doc with v3 deferral", duration_min: 15, energy: "low", done: false },
    ],
    related_tags: ["design", "onboarding", "roadmap"],
    due_date: null,
    mermaid_or_chart_data: null,
    confidence: 0.94,
    provider: "demo",
  },
  {
    id: "demo-6",
    created_at: "2026-12-21T17:00:00.000Z",
    raw_transcript:
      "Want to read Designing Data-Intensive Applications chapter 7 and the new AI evals guide this week whenever I have a free 15 or 30 minute slot.",
    intent: "spec",
    domain: "personal",
    project_name: "Reading & Learning",
    title: "Reading Queue: Systems & AI Evals",
    project_tag: "reading-list",
    summary:
      "Personal learning queue scheduled as 15m/30m bite-sized reading sprints eligible for Roll the Dice during low-energy windows.",
    action_items: [
      "Read Ch. 7 summary notes on transactions (30m)",
      "Skim AI evals golden-dataset checklist (15m)",
    ],
    micro_tasks: [
      { id: "mt-rd-1", title: "Read Ch. 7 key highlights on transactions", duration_min: 30, energy: "medium", done: false },
      { id: "mt-rd-2", title: "Skim AI evals golden-dataset guide", duration_min: 15, energy: "low", done: false },
    ],
    related_tags: ["reading", "evals", "learning"],
    due_date: null,
    mermaid_or_chart_data: null,
    confidence: 0.92,
    provider: "demo",
  },
  {
    id: "demo-7",
    created_at: "2026-12-21T18:20:00.000Z",
    raw_transcript:
      "Show a line chart of API latency across optimization sprints: Sprint 1 was 1850 ms, Sprint 2 was 1120 ms, Sprint 3 was 640 ms, and Sprint 4 dropped to 310 ms with Gemini Flash JSON mode.",
    intent: "chart",
    domain: "work",
    project_name: "Architecture & Evals",
    title: "P95 Routing Latency Across Sprints",
    project_tag: "perf-evals",
    summary:
      "Latency dropped 83% from 1850 ms in Sprint 1 to 310 ms in Sprint 4 after switching to strict JSON mode and compact prompts.",
    action_items: ["Track P50 and P95 regressions automatically in /evals"],
    micro_tasks: [
      { id: "mt-lat-1", title: "Compare Gemini Flash vs Ollama latency in evals", duration_min: 30, energy: "high", done: false },
    ],
    related_tags: ["metrics", "evals", "architecture"],
    due_date: null,
    mermaid_or_chart_data: {
      type: "line",
      title: "Latency Optimization Trend (ms)",
      x_label: "Sprint",
      y_label: "ms",
      data: [
        { label: "Sprint 1", value: 1850 },
        { label: "Sprint 2", value: 1120 },
        { label: "Sprint 3", value: 640 },
        { label: "Sprint 4", value: 310 },
      ],
    },
    confidence: 0.96,
    provider: "demo",
  },
  {
    id: "demo-8",
    created_at: "2026-12-21T19:45:00.000Z",
    raw_transcript:
      "Oh also don't forget to renew the personal domain name tomorrow morning and test the Ollama llama3.2 fallback with Wi-Fi turned off.",
    intent: "reminder",
    domain: "personal",
    project_name: "Personal Ops & Admin",
    title: "Renew Domain & Test Offline Ollama",
    project_tag: "infra-ops",
    summary:
      "Complete domain renewal and verify zero-network offline routing using local Ollama llama3.2.",
    action_items: [
      "Renew personal domain name (tomorrow morning)",
      "Test local Ollama llama3.2 routing with Wi-Fi disabled",
    ],
    micro_tasks: [
      { id: "mt-dom-1", title: "Renew personal domain in registrar", duration_min: 15, energy: "low", done: false },
      { id: "mt-dom-2", title: "Run offline Ollama test with Wi-Fi off", duration_min: 15, energy: "medium", done: false },
    ],
    related_tags: ["admin", "offline", "infra"],
    due_date: "tomorrow morning",
    mermaid_or_chart_data: null,
    confidence: 0.91,
    provider: "demo",
  },
];

export const FALLBACK_SIMULATE_TRANSCRIPTS = [
  "I need to prepare for my US visa interview next week — print DS-160 confirmation, double-check bank statements, and rehearse answers for 30 minutes.",
  "Plot a bar chart comparing monthly cloud costs: OpenAI paid tier 45 dollars, Claude API 38 dollars, managed DB 25 dollars, and voice-thought-os stack 0 dollars.",
  "Remind me to send the Q1 launch update to my work team tomorrow morning and schedule a 30-minute review block on Outlook.",
  "Want to read the Stripe engineering blog on idempotency keys and take notes for our backend API spec.",
  "Quick idea while driving: add a morning spoken briefing that reads my top 3 Focus Ring sprints before I reach the office.",
];
