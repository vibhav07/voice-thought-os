import type {
  EnergyLevel,
  ExistingThoughtRef,
  IntentType,
  LifeProfile,
  MermaidOrChartData,
  MicroTask,
  Thought,
} from "../types";

export const GEMINI_KEY_STORAGE = "thoughtos_gemini_api_key";

const SYSTEM_PROMPT = `You are the ThoughtOS Multi-Thought Intent Router. Convert a messy spoken transcript into STRICT JSON (no markdown fences, no commentary). If the user mentions multiple unrelated items (e.g. "book tickets for trip on 24th, pack bags, finalize resume, work on depaging and costing"), split them into separate objects in "thoughts". Keep compound noun phrases (like "work on depaging and costing") as ONE item, and keep chart/workflow prompts with data points as ONE item:
{
  "thoughts": [
    {
      "intent": "idea" | "reminder" | "note" | "chart" | "spec",
      "domain": "work" | "personal",
      "project_name": "Clean Title Case Project Name (reuse an existing project if closely related)",
      "title": "concise 3-9 word title",
      "project_tag": "lowercase-kebab-tag",
      "summary": "clear 1-2 sentence synthesis",
      "action_items": ["concrete next step"],
      "micro_tasks": [
        {
          "id": "unique-short-id",
          "title": "actionable 15 or 30 min Dopamine Cookie step",
          "duration_min": 15 or 30,
          "energy": "low" | "medium" | "high",
          "hp_tier": "low" | "medium" | "high",
          "xp": 25 | 45 | 90,
          "done": false
        }
      ],
      "related_tags": ["short-tag"],
      "due_date": "extracted natural date string (e.g. '24th', 'tomorrow') or null",
      "mermaid_or_chart_data": null | {
        "type": "bar" | "line" | "pie" | "mermaid" | "table",
        "title": "string",
        "data": [{"label": "string", "value": number}],
        "columns": ["string"],
        "rows": [["string or number"]],
        "mermaid": "valid mermaid flowchart syntax"
      },
      "confidence": 0.0 to 1.0,
      "raw_transcript": "snippet for this item",
      "merge_into_thought_id": "exact existing card id from Existing Cards if this is an update/follow-up, or null if new"
    }
  ]
}`;

export function getSavedGeminiKey(): string {
  try {
    return window.localStorage.getItem(GEMINI_KEY_STORAGE) || "";
  } catch {
    return "";
  }
}

export function setSavedGeminiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) window.localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
    else window.localStorage.removeItem(GEMINI_KEY_STORAGE);
  } catch {
    // Ignore storage errors
  }
}

function extractDueDate(text: string): string | null {
  const patterns = [
    /\b(tomorrow(?:\s+(?:morning|afternoon|evening|night|at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?))?)\b/i,
    /\b(today(?:\s+(?:evening|afternoon|at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?))?)\b/i,
    /\b(next\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|month)(?:\s+at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?)?)\b/i,
    /\b(this\s+(?:friday|monday|tuesday|wednesday|thursday|saturday|sunday|weekend|afternoon|evening))\b/i,
    /\b(by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|end\s+of\s+(?:day|week|month)|eod|eow|\d{1,2}\/\d{1,2}|\d{1,2}(?:st|nd|rd|th)))\b/i,
    /\b(before\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|noon|lunch|friday\s+eod))\b/i,
    /\b(in\s+\d+\s+(?:hours?|days?|weeks?))\b/i,
    /\b(end\s+of\s+(?:day|week|month|quarter))\b/i,
    /\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?)\b/i,
    /\b(?:on\s+(?:the\s+)?)(\d{1,2}(?:st|nd|rd|th)(?:\s+of\s+[a-z]+)?)\b/i,
    /\b(\d{1,2}(?:st|nd|rd|th))\b/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) return m[1].trim();
  }
  return null;
}

function inferProjectTag(lower: string): string {
  if (/trip|ticket|tickets|flight|flights|pack\b|bags?|luggage|hotel|travel|itinerary/.test(lower)) return "travel-trip";
  if (/visa|passport|ds-160|biometric|embassy|immigration|user filing|tax filing|\bfiling\b/.test(lower)) return "us-visa";
  if (/resume|cv\b|portfolio|interview|job\s+app|linkedin/.test(lower)) return "career-resume";
  if (/costing|depaging|pricing|invoice|budget|billing/.test(lower)) return "costing-ops";
  if (/\bdemo\b|prototype|pitch|showcase/.test(lower)) return "product-demos";
  if (/read|book|chapter|blog|article|paper|podcast|learn|course/.test(lower)) return "reading-list";
  if (/roadmap|q[1-4]|okr|strategy|sprint|launch/.test(lower)) return "q1-roadmap";
  if (/chrome|extension|manifest|popup|browser/.test(lower)) return "chrome-ext";
  if (/design|ui|ux|palette|tailwind|figma|mobile/.test(lower)) return "design-system";
  if (/eval|latency|benchmark|p95|p50|accuracy|token|cost/.test(lower)) return "perf-evals";
  if (/ollama|docker|deploy|domain|ssl|ci\/cd|github|server|infra/.test(lower)) return "infra-ops";
  if (/google|workspace|calendar|outlook|docs|tasks|oauth|apps script|webhook/.test(lower)) return "workspace-sync";
  if (/funnel|growth|retention|users|revenue|mrr|marketing/.test(lower)) return "growth-analytics";
  if (/meeting|sync|standup|1:1|retro|client/.test(lower)) return "team-notes";
  if (/architecture|pipeline|diagram|workflow|schema|api/.test(lower)) return "architecture";
  return "general";
}

function inferDomain(lower: string, userProfile?: LifeProfile): "work" | "personal" {
  const workCues = /\b(roadmap|q[1-4]|okr|sprint|meeting|sync|standup|1:1|client|team|outlook|manager|stakeholder|launch|funnel|revenue|mrr|api|spec|prd|architecture|latency|eval|deck|slides|budget|finance|work|office|portal|backend|frontend|repo|github|deploy|design|resume|cv|portfolio|interview|costing|depaging|pricing|invoice|billing|demo|prototype|pitch|showcase)\b/i;
  const personalCues = /\b(visa|passport|ds-160|filing|personal|home|grocery|buy |gym|workout|health|doctor|family|mom|dad|trip|vacation|flight|tickets?|pack\b|bags?|luggage|hotel|travel|read |book|chapter|hobby|guitar|basketball|domain|rent|bill|driving|commute|car)\b/i;

  if (userProfile?.personal_focus && lower.includes(userProfile.personal_focus.toLowerCase().split(" ")[0])) {
    return "personal";
  }
  const isWork = workCues.test(lower);
  const isPersonal = personalCues.test(lower);
  if (isPersonal && !/\b(client|team|outlook|office|roadmap|sprint|launch|costing|depaging|demo|resume)\b/i.test(lower)) return "personal";
  if (isWork) return "work";
  return "personal";
}

const PROJECT_STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "your", "about",
  "need", "want", "will", "have", "make", "work", "build", "create", "finish",
  "finalize", "complete", "book", "pack", "send", "call", "email", "check",
  "review", "update", "write", "plan", "prep", "prepare", "setup", "set",
  "get", "put", "run", "try", "fix", "add", "new", "some", "more", "next",
  "today", "tomorrow", "week", "month", "morning", "evening", "soon", "just",
  "also", "then", "please", "remind", "todo", "task", "idea", "note", "on", "to", "in", "of", "at", "by", "a", "an",
]);

function toTitleCase(input: string): string {
  return input
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length <= 2 && /^[a-z]+$/.test(w) ? w : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

function inferProjectName(lower: string, existingProjects: string[] = [], rawClause = ""): string {
  const rules = [
    { match: /trip|ticket|tickets|flight|flights|pack\b|bags?|luggage|hotel|travel|itinerary/, name: "Travel & Trip Planning" },
    { match: /visa|passport|ds-160|biometric|embassy|immigration|user filing|tax filing|\bfiling\b/, name: "US Visa & Filing" },
    { match: /resume|cv\b|portfolio|interview|linkedin/, name: "Career & Resume" },
    { match: /costing|depaging|pricing|invoice|budget|billing/, name: "Costing & Operations" },
    { match: /\bdemo\b|prototype|pitch|showcase/, name: "Product Demos" },
    { match: /read|book|chapter|blog|article|paper|learn|course/, name: "Reading & Learning" },
    { match: /roadmap|q[1-4]|okr|launch|funnel|growth|deck|slides|design/, name: "Q1 Product Roadmap" },
    { match: /eval|latency|benchmark|architecture|pipeline|workflow|api|schema|diagram/, name: "Architecture & Evals" },
    { match: /idea|what if|digest|driving|commute|voice-thought-os|thoughtos|extension|chrome/, name: "ThoughtOS Product Ideas" },
    { match: /domain|ssl|ollama|renew|bill|gym|health|grocery|buy /, name: "Personal Ops & Admin" },
    { match: /outlook|calendar|google|sync|meeting|standup/, name: "Work Coordination" },
  ];

  for (const r of rules) {
    if (r.match.test(lower)) {
      const existing = existingProjects.find((p) => p.toLowerCase() === r.name.toLowerCase());
      return existing || r.name;
    }
  }

  // Fuzzy word-overlap match against existing projects
  const clauseWords = lower
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !PROJECT_STOP_WORDS.has(w));

  for (const proj of existingProjects) {
    const pWords = proj.toLowerCase().split(/\s+/).filter((w) => w.length >= 4);
    if (clauseWords.some((cw) => pWords.includes(cw))) {
      return proj;
    }
  }

  // Dynamic noun-phrase project name instead of dumping into "General Inbox"
  const meaningful = (rawClause || lower)
    .replace(/[^a-zA-Z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !PROJECT_STOP_WORDS.has(w.toLowerCase()))
    .slice(0, 2);

  if (meaningful.length >= 1) {
    const derived = meaningful.map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
    const existing = existingProjects.find((p) => p.toLowerCase() === derived.toLowerCase());
    return existing || derived;
  }

  return existingProjects[0] || "General Inbox";
}

function extractRelatedTags(lower: string): string[] {
  const catalog: [string, RegExp][] = [
    ["travel", /visa|passport|flight|trip|embassy/],
    ["documents", /ds-160|passport|bank|statement|form|pdf|confirm/],
    ["admin", /renew|domain|portal|bill|pay|submit|admin/],
    ["reading", /read|book|chapter|blog|article|paper/],
    ["learning", /learn|course|study|notes|rehearse|prep/],
    ["metrics", /chart|funnel|latency|cost|ms|percent|users|growth/],
    ["evals", /eval|benchmark|accuracy|golden|threshold|p95/],
    ["architecture", /api|schema|pipeline|workflow|diagram|mermaid|backend/],
    ["ai-product", /llm|gemini|ollama|prompt|voice|digest|ai/],
    ["calendar", /calendar|outlook|schedule|invite|slot|tomorrow|monday|thursday|friday/],
    ["audio", /mic|speech|audio|voice|driving|commute/],
    ["design", /design|ui|ux|mobile|apple|layout/],
  ];
  return catalog.filter(([, re]) => re.test(lower)).map(([tag]) => tag).slice(0, 4);
}

function extractNumericPairs(text: string): { label: string; value: number }[] {
  const pairs: { label: string; value: number }[] = [];
  const regex =
    /([A-Za-z][A-Za-z0-9\s\-/]{1,22}?)(?:\s*[:=-]|\s+was|\s+is|\s+dropped\s+to|\s+at)?\s+(\$?\d+(?:\.\d+)?)\s*(?:%|ms|dollars|users|k|m|hrs|hours|mins|pts|tasks)?(?=[,.;\n]|\s+and\s|$)/gi;
  const stopWords = new Set(["a", "an", "the", "to", "of", "in", "on", "for", "with", "plot", "chart", "show", "graph", "compare", "comparing", "at", "and", "our", "my", "by"]);
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    let label = m[1].trim().replace(/^(?:and|then|plus|with|of|comparing|compare|between)\s+/i, "").trim();
    const value = Number(m[2].replace("$", ""));
    if (!Number.isFinite(value)) continue;
    const words = label.toLowerCase().split(/\s+/);
    if (words.length === 0 || (words.length === 1 && stopWords.has(words[0]))) continue;
    if (label.length >= 2 && label.length <= 24) {
      pairs.push({ label: label[0].toUpperCase() + label.slice(1), value });
    }
  }
  return pairs.slice(0, 8);
}

function extractMermaidFlow(text: string): string {
  const cleaned = text
    .replace(/^.*?(?:workflow|flowchart|diagram|pipeline|flow)\s*(?:for|of|showing)?[^:]*:\s*/i, "")
    .replace(/\.$/, "");
  const parts = cleaned
    .split(/,|->|→|\bthen\b|\band then\b/i)
    .map((p) => p.trim())
    .filter((p) => p.length > 2 && p.length < 48)
    .slice(0, 6);

  if (parts.length < 2) {
    return `flowchart LR\n  A[Voice Input] --> B[Intent Router]\n  B --> C[Dopamine Cookies]\n  C --> D[Local Vault]`;
  }
  const lines = ["flowchart LR"];
  for (let i = 0; i < parts.length - 1; i++) {
    lines.push(
      `  ${String.fromCharCode(65 + i)}["${parts[i].replace(/["[\]]/g, "")}"] --> ${String.fromCharCode(66 + i)}["${parts[i + 1].replace(/["[\]]/g, "")}"]`
    );
  }
  return lines.join("\n");
}

function makeTitle(text: string, intent: IntentType): string {
  const stripped = text
    .replace(/^(?:uh+|um+|okay+|so+|hey+|oh+|wait,?\s*)+/i, "")
    .replace(
      /^(?:remind me to|don't forget to|please|can you|i need to|we should|idea:|quick idea[^:]*:|meeting note[^:]*:|project spec[^:]*:|plot a (?:bar|line|pie) chart (?:of|comparing)|show a (?:bar|line|pie) chart of|draw a (?:workflow|flowchart|diagram) (?:for|of)|create a table of|want to read)\s*/i,
      ""
    )
    .replace(/[.!?]+$/, "")
    .trim();
  const words = stripped.split(/\s+/).filter(Boolean).slice(0, 7);
  const title = words.join(" ").replace(/[,:;]+$/, "") || `${intent[0].toUpperCase()}${intent.slice(1)} Capture`;
  return title[0].toUpperCase() + title.slice(1);
}

function buildCookies(
  actionItems: string[],
  intent: IntentType,
  title: string,
  defaultSprint: 15 | 30 = 15
): MicroTask[] {
  const prefix = `mt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const source = actionItems.length > 0 ? actionItems : [`Quick step: ${title}`];
  return source.slice(0, 4).map((item, idx) => {
    const lower = item.toLowerCase();
    const needsDeep = /\b(build|write|draft|design|rehearse|form|ds-160|audit|analyze|compare|spec|read|implement|prototype)\b/.test(lower);
    const duration_min: 15 | 30 = needsDeep || defaultSprint === 30 ? 30 : 15;
    const rawEnergy: EnergyLevel = /\b(build|design|rehearse|ds-160|audit|analyze|implement|prototype)\b/.test(lower)
      ? "high"
      : /\b(draft|review|read|prepare|schedule|notes|explore|validate)\b/.test(lower)
        ? "medium"
        : "low";
    const energy: EnergyLevel = intent === "idea" && rawEnergy === "low" ? "medium" : rawEnergy;
    const hp_tier: EnergyLevel =
      duration_min === 30 && energy === "high" ? "high" : energy === "low" ? "low" : "medium";
    const xp = hp_tier === "high" ? 90 : hp_tier === "medium" ? 45 : 25;
    return { id: `${prefix}-${idx + 1}`, title: item, duration_min, energy, hp_tier, xp, done: false };
  });
}

function rewriteTitle(clause: string, intent: IntentType): string {
  const base = makeTitle(clause, intent);
  const lower = base.toLowerCase();
  if (/^user filing$/i.test(lower)) return "Complete User Filing";
  if (/^pack bags$/i.test(lower)) return "Pack Bags for Trip";
  if (/^book tickets\b/i.test(lower)) return toTitleCase(base).replace(/\bFor\b/g, "for").replace(/\bOn\b/g, "on");
  if (/^work on depaging and costing$/i.test(lower)) return "Work on Depaging & Costing";
  if (/^build a (\d+ demo)$/i.test(lower)) return base.replace(/^build a /i, "Build ");
  const hasLeadingVerb = /^(complete|book|pack|finalize|work|build|create|review|prepare|draft|write|send|call|email|schedule|renew|submit|update|fix|configure|setup|set up|plan|read|buy|pay|clean|organize|research|plot|show|draw)\b/i.test(base);
  if (!hasLeadingVerb && intent === "reminder" && base.split(/\s+/).length <= 3) {
    return `Complete ${toTitleCase(base)}`;
  }
  return base[0].toUpperCase() + base.slice(1);
}

function generateSummary(
  clause: string,
  title: string,
  domain: "work" | "personal",
  dueDate: string | null
): string {
  const lower = clause.toLowerCase();
  const dueSuffix = dueDate ? ` Target completion: ${dueDate}.` : "";
  if (/filing|visa|passport|ds-160/.test(lower)) {
    return `Organize required documents, complete the ${lower.replace(/^complete\s+/i, "")} submission, and save confirmation details.${dueSuffix}`;
  }
  if (/tickets?|flights?/.test(lower)) {
    return `Compare travel options, lock in bookings, and save itinerary confirmation to your calendar.${dueSuffix}`;
  }
  if (/pack\b|bags?|luggage/.test(lower)) {
    return `Prepare a trip packing checklist and pack essentials, chargers, and travel documents.${dueSuffix}`;
  }
  if (/resume|cv\b|portfolio/.test(lower)) {
    return `Polish recent achievements, tighten formatting, and export the final ready-to-share resume.${dueSuffix}`;
  }
  if (/depaging|costing|pricing|budget/.test(lower)) {
    return `Audit inputs and finalize the ${lower.replace(/^work on\s+/i, "")} breakdown before sharing with stakeholders.${dueSuffix}`;
  }
  if (/\bdemo\b|prototype|showcase/.test(lower)) {
    return `Define the core demo flow, assemble the working build, and run a quick end-to-end walkthrough.${dueSuffix}`;
  }
  if (clause.length > 120) {
    return `${clause.slice(0, 157).trim()}...`;
  }
  const scopeLabel = domain === "work" ? "Work deliverable" : "Personal action item";
  return `${scopeLabel}: ${title.replace(/[.!?]+$/, "")} broken into focused Dopamine Cookie steps.${dueSuffix}`;
}

function generateStructuredSteps(
  clause: string,
  title: string,
  intent: IntentType
): string[] {
  const lower = clause.toLowerCase();
  if (/filing|visa|passport|ds-160/.test(lower)) {
    return [
      "Gather required documents and portal details",
      "Submit filing and save confirmation receipt",
    ];
  }
  if (/tickets?|flights?/.test(lower)) {
    return [
      "Compare routes, timings, and fares",
      "Book tickets and add confirmation to calendar",
    ];
  }
  if (/pack\b|bags?|luggage/.test(lower)) {
    return [
      "Write quick packing checklist for the trip",
      "Pack essentials, chargers, and travel documents",
    ];
  }
  if (/resume|cv\b|portfolio/.test(lower)) {
    return [
      "Update latest impact metrics and projects",
      "Proofread layout and export final PDF",
    ];
  }
  if (/depaging|costing|pricing|budget/.test(lower)) {
    return [
      "Review depaging items and costing inputs",
      "Finalize costing sheet and share update",
    ];
  }
  if (/\bdemo\b|prototype|showcase/.test(lower)) {
    return [
      "Outline core demo flow and key screens",
      "Build working prototype and test end-to-end",
    ];
  }
  if (intent === "chart") {
    return [`Review chart metrics for ${title}`, `Share visual insight with stakeholders`];
  }
  return [
    `Clarify scope & next step for ${title}`,
    `Complete first focused block on ${title}`,
  ];
}

export function localRouteThought(
  transcript: string,
  options: {
    user_profile?: LifeProfile;
    existing_projects?: string[];
    source_url?: string;
    recording_id?: string;
    recording_transcript?: string;
  } = {}
): Thought {
  const started = performance.now();
  const text = transcript.trim();
  const lower = text.toLowerCase();
  const dueDate = extractDueDate(text);
  const projectTag = inferProjectTag(lower);
  const domain = inferDomain(lower, options.user_profile);
  const projectName = inferProjectName(lower, options.existing_projects || [], text);
  const relatedTags = extractRelatedTags(lower);

  const hasMermaidCue = /\b(flowchart|workflow diagram|mermaid|architecture diagram|state diagram|draw a (?:diagram|flow|flowchart)|sequence diagram|pipeline diagram)\b/i.test(lower);
  const hasChartCue = /\b(bar chart|line chart|pie chart|plot|graph|chart|histogram|funnel|breakdown|table comparing|structured table|metrics table|create a table|make a table|visualize|comparison table)\b/i.test(lower);
  const hasSpecCue = /\b(project spec|technical spec|prd|specification|requirements|api contract|mvp scope|acceptance criteria|v1 spec|architecture spec)\b/i.test(lower);
  const hasNoteCue = /\b(meeting note|notes? from|sync with|standup|1:1|retro|debrief|call with|interview note|client call|summary of our|agreed on|action items from)\b/i.test(lower);
  const hasReminderCue = /\b(remind me|don't forget|remember to|schedule|book\b|pack\b|finalize\b|filing\b|todo|to-do|follow up with|ping|send .* by|submit .* by|renew|buy |pick up|deadline|due |gotta call|need to send|need to submit|need to reply|email .* tomorrow|call .* tomorrow|need to prepare|file for|build a\b|work on\b)\b/i.test(lower);
  const hasIdeaCue = /\b(idea|what if|crazy thought|brainstorm|concept|would be cool|feature pitch|thought while|hypothesis|experiment|maybe we should build|how about)\b/i.test(lower);

  let intent: IntentType = "idea";
  let confidence = 0.82;
  let viz: MermaidOrChartData | null = null;

  if (hasMermaidCue) {
    intent = "chart";
    confidence = 0.94;
    viz = { type: "mermaid", title: makeTitle(text, "chart"), mermaid: extractMermaidFlow(text) };
  } else if (hasChartCue) {
    intent = "chart";
    const pairs = extractNumericPairs(text);
    const chartType = /\bline chart|trend|over time|across sprints\b/i.test(lower)
      ? "line"
      : /\bpie chart|share|percentage|allocation|split\b/i.test(lower)
        ? "pie"
        : /\btable\b/i.test(lower)
          ? "table"
          : "bar";
    confidence = pairs.length >= 2 ? 0.95 : 0.84;
    viz =
      chartType === "table"
        ? {
            type: "table",
            title: makeTitle(text, "chart"),
            columns: ["Item", "Value"],
            rows: pairs.length >= 2 ? pairs.map((p) => [p.label, p.value]) : [["Item A", "Low"], ["Item B", "High"]],
          }
        : {
            type: chartType,
            title: makeTitle(text, "chart"),
            data: pairs.length >= 2 ? pairs : [{ label: "A", value: 40 }, { label: "B", value: 65 }],
          };
  } else if (hasSpecCue) {
    intent = "spec";
    confidence = 0.91;
  } else if (hasNoteCue) {
    intent = "note";
    confidence = 0.92;
  } else if (hasReminderCue || dueDate) {
    intent = "reminder";
    confidence = dueDate ? 0.95 : 0.88;
  } else if (hasIdeaCue) {
    intent = "idea";
    confidence = 0.91;
  }

  if (hasReminderCue && hasIdeaCue) confidence = Math.min(confidence, 0.74);

  const title = rewriteTitle(text, intent);
  const clauses = text
    .replace(/^(?:uh+|um+|okay+|so+|hey+|oh+|wait,?\s*)+/i, "")
    .split(/\s+and\s+(?:also\s+)?|,\s*|\.\s+|;\s+|—\s*/i)
    .map((c) => c.trim().replace(/[.!?]+$/, ""))
    .filter((c) => c.length > 8 && c.length < 110)
    .map((c) =>
      c.replace(/^(?:remind me to|don't forget to|remember to|need to|i need to|gotta|make sure to)\s+/i, "").trim()
    )
    .filter((c) => c.length > 5)
    .map((c) => c[0].toUpperCase() + c.slice(1))
    .slice(0, 3);

  const actionItems =
    clauses.length >= 2
      ? clauses
      : generateStructuredSteps(text, title, intent);
  const summary = generateSummary(text, title, domain, dueDate);
  const microTasks = buildCookies(
    actionItems,
    intent,
    title,
    options.user_profile?.default_sprint_min || 15
  );

  return {
    id: `thought-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    created_at: new Date().toISOString(),
    intent,
    domain,
    project_name: projectName,
    title,
    project_tag: projectTag,
    summary,
    action_items: actionItems,
    micro_tasks: microTasks,
    related_tags: relatedTags,
    due_date: dueDate,
    mermaid_or_chart_data: viz,
    confidence: Number(confidence.toFixed(2)),
    raw_transcript: text,
    recording_id: options.recording_id,
    recording_transcript: options.recording_transcript || text,
    source_url: options.source_url || null,
    provider: "on-device-router",
    latency_ms: Number((performance.now() - started).toFixed(2)),
  };
}

export function splitTranscriptIntoClauses(transcript: string): string[] {
  const clean = transcript.trim();
  if (!clean) return [];
  const lower = clean.toLowerCase();

  // Never split chart/table/mermaid prompts that contain comma-separated data points
  const hasMermaidCue = /\b(flowchart|workflow diagram|mermaid|architecture diagram|state diagram|draw a (?:diagram|flow|flowchart)|sequence diagram|pipeline diagram)\b/i.test(lower);
  const hasChartCue = /\b(bar chart|line chart|pie chart|plot|graph|chart|histogram|funnel|table comparing|structured table|metrics table|create a table|make a table|visualize|comparison table)\b/i.test(lower);
  if (hasMermaidCue || hasChartCue) {
    return [clean];
  }

  // Only split on "and <actionVerb>" so compound phrases like "work on depaging and costing" stay intact
  const actionVerbSplit =
    /\s+\band\b\s+(?=(?:build|book|pack|finalize|work|file|call|email|send|buy|schedule|prepare|review|write|fix|update|renew|submit|create|finish|pay|plan|read|check|clean|draft|prep|set up|setup|talk|meet|organize|research)\b)/i;

  const normalized = clean
    .replace(
      /\s+(?:and\s+also|and\s+then|then\s+also|also\s+need\s+to|plus\s+i\s+need\s+to)\s+/gi,
      "; "
    )
    .replace(/,\s+and\s+/gi, "; ");

  const rawParts = normalized
    .split(/(?:;|\n|\.(?=\s+|$)|,\s*)/)
    .flatMap((part) => part.split(actionVerbSplit))
    .map((part) =>
      part
        .trim()
        .replace(/^(?:and|also|then|plus|uh+|um+|okay+|so+|hey+|next)\s+/i, "")
        .replace(/[.!?]+$/, "")
        .trim()
    )
    .filter((part) => {
      const words = part.split(/\s+/).filter(Boolean);
      return part.length >= 5 && words.length >= 2;
    });

  return rawParts.length > 0 ? rawParts : [clean];
}

export function localRouteTranscriptMulti(
  transcript: string,
  options: {
    user_profile?: LifeProfile;
    existing_projects?: string[];
    source_url?: string;
    recording_id?: string;
  } = {}
): Thought[] {
  const clauses = splitTranscriptIntoClauses(transcript);
  const ts = Date.now();
  const recordingId =
    options.recording_id || `rec-${ts}-${Math.random().toString(36).slice(2, 6)}`;
  const knownProjects = [...(options.existing_projects || [])];

  return clauses.map((clause, idx) => {
    const routed = localRouteThought(clause, {
      ...options,
      existing_projects: knownProjects,
      recording_id: recordingId,
      recording_transcript: transcript,
    });
    if (
      routed.project_name &&
      !knownProjects.some((p) => p.toLowerCase() === routed.project_name!.toLowerCase())
    ) {
      knownProjects.push(routed.project_name);
    }
    return {
      ...routed,
      id: `thought-${ts}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      raw_transcript: clause,
      recording_id: recordingId,
      recording_transcript: transcript,
      provider: clauses.length > 1 ? "on-device-multi" : "on-device-router",
    };
  });
}

export async function routeWithGeminiDirectMulti(
  transcript: string,
  apiKey: string,
  options: {
    user_profile?: LifeProfile;
    existing_projects?: string[];
    existing_thoughts?: ExistingThoughtRef[];
    source_url?: string;
    recording_id?: string;
  } = {}
): Promise<Thought[]> {
  const started = performance.now();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;
  const profileBlock = options.user_profile
    ? `\nUser Life Profile: ${JSON.stringify(options.user_profile)}`
    : "";
  const projectsBlock = options.existing_projects?.length
    ? `\nExisting Projects (reuse if matching): ${options.existing_projects.join(", ")}`
    : "";
  const cardsBlock = options.existing_thoughts?.length
    ? `\nExisting Cards (set merge_into_thought_id if update/follow-up):\n${options.existing_thoughts
        .slice(0, 20)
        .map(
          (c) =>
            `- id="${c.id}" | ${c.domain} | ${c.project_name} | "${c.title}" | tasks: ${(
              c.action_items || []
            )
              .slice(0, 3)
              .join("; ")}`
        )
        .join("\n")}`
    : "";
  const prompt = `${SYSTEM_PROMPT}${profileBlock}${projectsBlock}${cardsBlock}\nTranscript:\n${transcript}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
    }),
  });
  if (!res.ok) throw new Error(`Gemini error (${res.status})`);
  const json = await res.json();
  const raw = (json?.candidates?.[0]?.content?.parts?.[0]?.text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const parsed = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  const rawItems: Record<string, unknown>[] = Array.isArray(parsed.thoughts)
    ? parsed.thoughts
    : [parsed];
  const latencyMs = Number((performance.now() - started).toFixed(2));
  const ts = Date.now();
  const recordingId =
    options.recording_id || `rec-${ts}-${Math.random().toString(36).slice(2, 6)}`;

  return rawItems.map((item, idx) => ({
    id: `thought-${ts}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    created_at: new Date().toISOString(),
    intent: (item.intent as IntentType) || "idea",
    domain: item.domain === "work" ? "work" : "personal",
    project_name: String(item.project_name || "General Inbox"),
    title: String(item.title || transcript.slice(0, 48)),
    project_tag: String(item.project_tag || "general"),
    summary: String(item.summary || item.raw_transcript || transcript),
    action_items: Array.isArray(item.action_items) ? (item.action_items as string[]) : [],
    micro_tasks: Array.isArray(item.micro_tasks) ? (item.micro_tasks as MicroTask[]) : [],
    related_tags: Array.isArray(item.related_tags) ? (item.related_tags as string[]) : [],
    due_date: (item.due_date as string | null) ?? null,
    mermaid_or_chart_data: (item.mermaid_or_chart_data as MermaidOrChartData | null) ?? null,
    confidence: typeof item.confidence === "number" ? item.confidence : 0.88,
    raw_transcript: String(item.raw_transcript || transcript),
    merge_into_thought_id:
      typeof item.merge_into_thought_id === "string" ? item.merge_into_thought_id : null,
    recording_id: recordingId,
    recording_transcript: transcript,
    source_url: options.source_url || null,
    provider: "gemini-direct",
    latency_ms: latencyMs,
  }));
}

export async function routeWithGeminiDirect(
  transcript: string,
  apiKey: string,
  options: { user_profile?: LifeProfile; existing_projects?: string[]; source_url?: string } = {}
): Promise<Thought> {
  const results = await routeWithGeminiDirectMulti(transcript, apiKey, options);
  return results[0];
}
