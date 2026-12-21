import Dexie, { type Table } from "dexie";
import type { Thought } from "./types";

class ThoughtOSDatabase extends Dexie {
  thoughts!: Table<Thought, string>;

  constructor() {
    super("voice-thought-os-db");
    this.version(1).stores({
      thoughts: "id, intent, project_tag, created_at, confidence",
    });
  }
}

export const db = new ThoughtOSDatabase();

export const FALLBACK_DEMO_THOUGHTS: Thought[] = [
  {
    id: "demo-1",
    created_at: "2026-12-21T09:15:00.000Z",
    raw_transcript:
      "Remind me to send the Q1 product roadmap slides to Sarah next Thursday at 3 PM and confirm the user research budget with finance before Friday.",
    intent: "reminder",
    title: "Send Q1 Roadmap Slides & Confirm Budget",
    project_tag: "q1-roadmap",
    summary:
      "Deliver the updated Q1 product roadmap deck to Sarah and finalize user research budget approval with finance.",
    action_items: [
      "Send Q1 product roadmap slides to Sarah (next Thursday 3 PM)",
      "Confirm user research budget with finance (before Friday)",
    ],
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
    title: "Weekly Voice Capture Funnel",
    project_tag: "growth-analytics",
    summary:
      "Visualized 5-stage activation funnel from impressions (420) down to Week-2 retained users (38, 9.0% end-to-end conversion).",
    action_items: [
      "Investigate drop-off between PWA installs (94) and first captures (62)",
      "Add 1-click Demo Mode simulation on first launch",
    ],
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
    title: "Sunday Audio Digest for Commute Voice Notes",
    project_tag: "voice-os",
    summary:
      "Context-aware capture that adapts to walking/driving states and synthesizes the week's voice ideas into a concise 2-minute Sunday audio briefing.",
    action_items: [
      "Prototype weekly digest summarization prompt",
      "Explore Web Speech + TTS playback pipeline for zero-cost audio briefing",
    ],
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
    title: "Voice Routing & Confidence Gate Flow",
    project_tag: "architecture",
    summary:
      "Mermaid flowchart mapping voice capture through Web Speech transcription and the 0.75 confidence gate into auto-sync or human review.",
    action_items: [
      "Validate 0.75 confidence threshold against the 25-utterance golden eval set",
    ],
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
      "Meeting note from design sync with Maya and Arun: agreed on dark charcoal background with high-contrast yellow CTA, keep capture under 1 tap on mobile, and defer multi-user workspaces to v2.",
    intent: "note",
    title: "Design Sync: High-Contrast Mobile Capture",
    project_tag: "design-system",
    summary:
      "Team aligned on dark charcoal + yellow visual palette, 1-tap mobile capture target, and pushing multi-user collaboration to v2.",
    action_items: [
      "Update Tailwind palette tokens to #0B0D10 charcoal and #FACC15 yellow",
      "Document v2 multi-user deferral in roadmap",
    ],
    due_date: null,
    mermaid_or_chart_data: null,
    confidence: 0.94,
    provider: "demo",
  },
  {
    id: "demo-6",
    created_at: "2026-12-21T17:00:00.000Z",
    raw_transcript:
      "Project spec for Chrome Extension v1: manifest V3 popup grabs active tab URL and title as context, supports voice or text capture, saves offline in chrome storage local, and exports clean YAML frontmatter markdown in one click.",
    intent: "spec",
    title: "Chrome Extension v1 Spec (Manifest V3)",
    project_tag: "chrome-ext",
    summary:
      "Lightweight MV3 popup capturing active browser tab context alongside voice/text input, with offline storage and 1-click Markdown export.",
    action_items: [
      "Define minimal permissions: activeTab and storage",
      "Add graceful fallback when local API server is unreachable",
      "Include 1-click Markdown bundle export button",
    ],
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
    title: "P95 Routing Latency Across Sprints",
    project_tag: "perf-evals",
    summary:
      "Latency dropped 83% from 1850 ms in Sprint 1 to 310 ms in Sprint 4 after switching to strict JSON mode and compact prompts.",
    action_items: ["Track P50 and P95 regressions automatically in /evals"],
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
    title: "Renew Domain & Test Offline Ollama Mode",
    project_tag: "infra-ops",
    summary:
      "Complete domain renewal and verify zero-network offline routing using local Ollama llama3.2.",
    action_items: [
      "Renew personal domain name (tomorrow morning)",
      "Test local Ollama llama3.2 routing with Wi-Fi disabled",
    ],
    due_date: "tomorrow morning",
    mermaid_or_chart_data: null,
    confidence: 0.91,
    provider: "demo",
  },
];

export const FALLBACK_SIMULATE_TRANSCRIPTS = [
  "Plot a bar chart comparing monthly cloud costs: OpenAI paid tier 45 dollars, Claude API 38 dollars, managed DB 25 dollars, and voice-thought-os stack 0 dollars.",
  "Remind me to publish the voice-thought-os v1 launch thread on LinkedIn next Monday at 9 AM and pin the GitHub repo.",
  "Quick idea while walking: add a keyboard shortcut cmd+shift+v in the Chrome extension so I can dump thoughts without touching the mouse.",
  "Meeting note with Priya: enterprise users care most about local-first privacy, zero API data retention, and clean Obsidian Markdown compatibility.",
  "Draw a flowchart for two-way Google Workspace sync: Thought captured, Intent classified, Tasks pushed to Google Tasks, Notes appended to Google Doc, Calendar event created if due date exists.",
];
