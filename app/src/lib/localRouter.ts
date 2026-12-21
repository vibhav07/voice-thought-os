import type {
  EnergyLevel,
  IntentType,
  LifeProfile,
  MermaidOrChartData,
  MicroTask,
  Thought,
} from "../types";

export const GEMINI_KEY_STORAGE = "thoughtos_gemini_api_key";

const SYSTEM_PROMPT = `You are the ThoughtOS Intent Router. Convert a messy spoken transcript into STRICT JSON (no markdown fences, no commentary):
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
  "due_date": "extracted natural date string or null",
  "mermaid_or_chart_data": null | {
    "type": "bar" | "line" | "pie" | "mermaid" | "table",
    "title": "string",
    "data": [{"label": "string", "value": number}],
    "columns": ["string"],
    "rows": [["string or number"]],
    "mermaid": "valid mermaid flowchart syntax"
  },
  "confidence": 0.0 to 1.0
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
    /\b(by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|end\s+of\s+(?:day|week|month)|eod|eow|\d{1,2}\/\d{1,2}))\b/i,
    /\b(before\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|noon|lunch|friday\s+eod))\b/i,
    /\b(in\s+\d+\s+(?:hours?|days?|weeks?))\b/i,
    /\b(end\s+of\s+(?:day|week|month|quarter))\b/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) return m[1].trim();
  }
  return null;
}

function inferProjectTag(lower: string): string {
  if (/visa|passport|ds-160|biometric|embassy|immigration/.test(lower)) return "us-visa";
  if (/read|book|chapter|blog|article|paper|podcast|learn|course/.test(lower)) return "reading-list";
  if (/roadmap|q[1-4]|okr|strategy|sprint|launch/.test(lower)) return "q1-roadmap";
  if (/chrome|extension|manifest|popup|browser/.test(lower)) return "chrome-ext";
  if (/design|ui|ux|palette|tailwind|figma|mobile/.test(lower)) return "design-system";
  if (/eval|latency|benchmark|p95|p50|accuracy|token|cost/.test(lower)) return "perf-evals";
  if (/ollama|docker|deploy|domain|ssl|ci\/cd|github|server|infra/.test(lower)) return "infra-ops";
  if (/google|workspace|calendar|outlook|docs|tasks|oauth|apps script|webhook/.test(lower)) return "workspace-sync";
  if (/funnel|growth|retention|users|pricing|revenue|mrr|marketing|linkedin/.test(lower)) return "growth-analytics";
  if (/meeting|sync|standup|1:1|retro|client|interview/.test(lower)) return "team-notes";
  if (/architecture|pipeline|diagram|workflow|schema|api/.test(lower)) return "architecture";
  return "general";
}

function inferDomain(lower: string, userProfile?: LifeProfile): "work" | "personal" {
  const workCues = /\b(roadmap|q[1-4]|okr|sprint|meeting|sync|standup|1:1|client|team|outlook|manager|stakeholder|launch|funnel|revenue|mrr|api|spec|prd|architecture|latency|eval|deck|slides|budget|finance|work|office|portal|backend|frontend|repo|github|deploy|design)\b/i;
  const personalCues = /\b(visa|passport|ds-160|personal|home|grocery|buy |gym|workout|health|doctor|family|mom|dad|trip|vacation|flight|read |book|chapter|hobby|guitar|basketball|domain|rent|bill|driving|commute|car)\b/i;

  if (userProfile?.personal_focus && lower.includes(userProfile.personal_focus.toLowerCase().split(" ")[0])) {
    return "personal";
  }
  const isWork = workCues.test(lower);
  const isPersonal = personalCues.test(lower);
  if (isPersonal && !/\b(client|team|outlook|office|roadmap|sprint|launch)\b/i.test(lower)) return "personal";
  if (isWork) return "work";
  return "personal";
}

function inferProjectName(lower: string, existingProjects: string[] = []): string {
  const rules = [
    { match: /visa|passport|ds-160|biometric|embassy/, name: "US Visa Application" },
    { match: /read|book|chapter|blog|article|paper|learn|course/, name: "Reading & Learning" },
    { match: /roadmap|q[1-4]|okr|launch|funnel|growth|pricing|deck|slides|design/, name: "Q1 Product Roadmap" },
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

export function localRouteThought(
  transcript: string,
  options: { user_profile?: LifeProfile; existing_projects?: string[]; source_url?: string } = {}
): Thought {
  const started = performance.now();
  const text = transcript.trim();
  const lower = text.toLowerCase();
  const dueDate = extractDueDate(text);
  const projectTag = inferProjectTag(lower);
  const domain = inferDomain(lower, options.user_profile);
  const projectName = inferProjectName(lower, options.existing_projects || []);
  const relatedTags = extractRelatedTags(lower);

  const hasMermaidCue = /\b(flowchart|workflow diagram|mermaid|architecture diagram|state diagram|draw a (?:diagram|flow|flowchart)|sequence diagram|pipeline diagram)\b/i.test(lower);
  const hasChartCue = /\b(bar chart|line chart|pie chart|plot|graph|chart|histogram|funnel|breakdown|table comparing|structured table|metrics table|create a table|make a table|visualize|comparison table)\b/i.test(lower);
  const hasSpecCue = /\b(project spec|technical spec|prd|specification|requirements|api contract|mvp scope|acceptance criteria|v1 spec|architecture spec)\b/i.test(lower);
  const hasNoteCue = /\b(meeting note|notes? from|sync with|standup|1:1|retro|debrief|call with|interview note|client call|summary of our|agreed on|action items from)\b/i.test(lower);
  const hasReminderCue = /\b(remind me|don't forget|remember to|schedule|book a|calendar|todo|to-do|follow up with|ping|send .* by|submit .* by|renew|buy |pick up|deadline|due |gotta call|need to send|need to submit|need to reply|email .* tomorrow|call .* tomorrow|need to prepare|file for)\b/i.test(lower);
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

  const title = makeTitle(text, intent);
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

  const actionItems = clauses.length > 0 ? clauses : [`Review: ${title}`];
  const microTasks = buildCookies(actionItems, intent, title, options.user_profile?.default_sprint_min || 15);

  return {
    id: `thought-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    created_at: new Date().toISOString(),
    intent,
    domain,
    project_name: projectName,
    title,
    project_tag: projectTag,
    summary: text.length > 180 ? `${text.slice(0, 177).trim()}...` : text,
    action_items: actionItems,
    micro_tasks: microTasks,
    related_tags: relatedTags,
    due_date: dueDate,
    mermaid_or_chart_data: viz,
    confidence: Number(confidence.toFixed(2)),
    raw_transcript: text,
    source_url: options.source_url || null,
    provider: "on-device-router",
    latency_ms: Number((performance.now() - started).toFixed(2)),
  };
}

export async function routeWithGeminiDirect(
  transcript: string,
  apiKey: string,
  options: { user_profile?: LifeProfile; existing_projects?: string[]; source_url?: string } = {}
): Promise<Thought> {
  const started = performance.now();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;
  const profileBlock = options.user_profile
    ? `\nUser Life Profile: ${JSON.stringify(options.user_profile)}`
    : "";
  const projectsBlock = options.existing_projects?.length
    ? `\nExisting Projects (reuse if matching): ${options.existing_projects.join(", ")}`
    : "";
  const prompt = `${SYSTEM_PROMPT}${profileBlock}${projectsBlock}\nTranscript:\n${transcript}`;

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

  return {
    id: `thought-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    created_at: new Date().toISOString(),
    intent: parsed.intent || "idea",
    domain: parsed.domain === "work" ? "work" : "personal",
    project_name: parsed.project_name || "General Inbox",
    title: parsed.title || transcript.slice(0, 48),
    project_tag: parsed.project_tag || "general",
    summary: parsed.summary || transcript,
    action_items: Array.isArray(parsed.action_items) ? parsed.action_items : [],
    micro_tasks: Array.isArray(parsed.micro_tasks) ? parsed.micro_tasks : [],
    related_tags: Array.isArray(parsed.related_tags) ? parsed.related_tags : [],
    due_date: parsed.due_date ?? null,
    mermaid_or_chart_data: parsed.mermaid_or_chart_data ?? null,
    confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.88,
    raw_transcript: transcript,
    source_url: options.source_url || null,
    provider: "gemini-direct",
    latency_ms: Number((performance.now() - started).toFixed(2)),
  };
}
