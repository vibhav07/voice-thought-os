import { ThoughtRouteSchema } from "./schema.js";

const SYSTEM_PROMPT = `You are the voice-thought-os Intent Router. Convert a messy spoken transcript into STRICT JSON matching this exact schema (no markdown fences, no commentary):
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

export function parseRouterJson(rawText) {
  if (typeof rawText !== "string") {
    throw new Error("Router output must be a string");
  }
  const trimmed = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const startIdx = trimmed.indexOf("{");
  const endIdx = trimmed.lastIndexOf("}");
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error("No JSON object found in router output");
  }

  const parsed = JSON.parse(trimmed.slice(startIdx, endIdx + 1));
  return ThoughtRouteSchema.parse(parsed);
}

function extractDueDate(text) {
  const patterns = [
    /\b(tomorrow(?:\s+(?:morning|afternoon|evening|night|at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?))?)\b/i,
    /\b(today(?:\s+(?:evening|afternoon|at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?))?)\b/i,
    /\b(next\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|month)(?:\s+at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?)?)\b/i,
    /\b(this\s+(?:friday|monday|tuesday|wednesday|thursday|saturday|sunday|weekend|afternoon|evening))\b/i,
    /\b(by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|end\s+of\s+(?:day|week|month)|eod|eow|\d{1,2}\/\d{1,2}))\b/i,
    /\b(before\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|noon|lunch|friday\s+eod))\b/i,
    /\b(on\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?)\b/i,
    /\b(in\s+\d+\s+(?:hours?|days?|weeks?))\b/i,
    /\b(end\s+of\s+(?:day|week|month|quarter))\b/i,
  ];
  for (const re of patterns) {
    const match = text.match(re);
    if (match) return match[1].trim();
  }
  return null;
}

function inferProjectTag(lower) {
  if (/visa|passport|ds-160|biometric|embassy|immigration/.test(lower)) return "us-visa";
  if (/read|book|chapter|blog|article|paper|podcast|learn|course/.test(lower)) return "reading-list";
  if (/roadmap|q[1-4]|okr|strategy|sprint|launch/.test(lower)) return "q1-roadmap";
  if (/chrome|extension|manifest|popup|browser/.test(lower)) return "chrome-ext";
  if (/design|ui|ux|palette|tailwind|dark mode|figma|mobile/.test(lower)) return "design-system";
  if (/eval|latency|benchmark|p95|p50|accuracy|token|cost/.test(lower)) return "perf-evals";
  if (/ollama|docker|deploy|domain|ssl|ci\/cd|github|server|infra/.test(lower)) return "infra-ops";
  if (/google|workspace|calendar|outlook|docs|tasks|oauth|apps script|webhook/.test(lower)) return "workspace-sync";
  if (/funnel|growth|retention|users|pricing|revenue|mrr|marketing|linkedin/.test(lower))
    return "growth-analytics";
  if (/meeting|sync|standup|1:1|retro|client|interview/.test(lower)) return "team-notes";
  if (/architecture|pipeline|diagram|workflow|schema|api/.test(lower)) return "architecture";
  return "general";
}

function inferDomain(lower, userProfile) {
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

function inferProjectName(lower, existingProjects = []) {
  // Check exact/fuzzy reuse against existing projects first
  const rules = [
    { match: /visa|passport|ds-160|biometric|embassy/, name: "US Visa Application" },
    { match: /read|book|chapter|blog|article|paper|learn|course/, name: "Reading & Learning" },
    { match: /roadmap|q[1-4]|okr|launch|funnel|growth|pricing|deck|slides|design/, name: "Q1 Product Roadmap" },
    { match: /eval|latency|benchmark|architecture|pipeline|workflow|api|schema|diagram/, name: "Architecture & Evals" },
    { match: /idea|what if|digest|driving|commute|voice-thought-os|thoughtos|extension|chrome/, name: "ThoughtOS Product Ideas" },
    { match: /domain|ssl|ollama|renew|bill|gym|health|grocery|buy /, name: "Personal Ops & Admin" },
    { match: /outlook|calendar|google|sync|meeting|sync with|standup/, name: "Work Coordination" },
  ];

  for (const r of rules) {
    if (r.match.test(lower)) {
      const existing = existingProjects.find(
        (p) => p.toLowerCase() === r.name.toLowerCase()
      );
      return existing || r.name;
    }
  }
  return existingProjects[0] || "General Inbox";
}

function extractRelatedTags(lower) {
  const catalog = [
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
  const tags = [];
  for (const [tag, re] of catalog) {
    if (re.test(lower)) tags.push(tag);
  }
  return tags.slice(0, 4);
}

function extractNumericPairs(text) {
  const pairs = [];
  const regex = /([A-Za-z][A-Za-z0-9\s\-/]{1,22}?)(?:\s*[:=-]|\s+was|\s+is|\s+dropped\s+to|\s+at)?\s+(\$?\d+(?:\.\d+)?)\s*(?:%|ms|dollars|users|k|m|hrs|hours|mins|pts|tasks)?(?=[,.;\n]|\s+and\s|$)/gi;
  let m;
  const stopWords = new Set(["a", "an", "the", "to", "of", "in", "on", "for", "with", "plot", "chart", "show", "graph", "compare", "comparing", "at", "and", "our", "my", "by"]);
  while ((m = regex.exec(text)) !== null) {
    let label = m[1].trim().replace(/^(?:and|then|plus|with|of|comparing|compare|between)\s+/i, "").trim();
    const rawNum = m[2].replace("$", "");
    const value = Number(rawNum);
    if (!Number.isFinite(value)) continue;
    const words = label.toLowerCase().split(/\s+/);
    if (words.length === 0 || (words.length === 1 && stopWords.has(words[0]))) continue;
    if (/^(sprint|step|stage|q|week|month|tier|v)\s*\d*$/i.test(label) || words.length <= 4) {
      label = label.replace(/\s+/g, " ");
      if (label.length >= 2 && label.length <= 24) {
        pairs.push({ label: label[0].toUpperCase() + label.slice(1), value });
      }
    }
  }
  return pairs.slice(0, 8);
}

function extractMermaidFlow(text) {
  const cleaned = text
    .replace(/^.*?(?:workflow|flowchart|diagram|pipeline|flow)\s*(?:for|of|showing)?[^:]*:\s*/i, "")
    .replace(/\.$/, "");
  const parts = cleaned
    .split(/,|->|→|\bthen\b|\band then\b/i)
    .map((p) => p.trim())
    .filter((p) => p.length > 2 && p.length < 48)
    .slice(0, 6);

  if (parts.length < 2) {
    return `flowchart LR\n  A[Voice Input] --> B[Intent Router]\n  B --> C[Structured JSON]\n  C --> D[Vault & Sync]`;
  }

  const lines = ["flowchart LR"];
  for (let i = 0; i < parts.length - 1; i++) {
    const aId = String.fromCharCode(65 + i);
    const bId = String.fromCharCode(66 + i);
    const aLabel = parts[i].replace(/["\[\]]/g, "");
    const bLabel = parts[i + 1].replace(/["\[\]]/g, "");
    lines.push(`  ${aId}["${aLabel}"] --> ${bId}["${bLabel}"]`);
  }
  return lines.join("\n");
}

function makeTitle(text, intent) {
  const stripped = text
    .replace(/^(?:uh+|um+|okay+|so+|hey+|oh+|wait,?\s*)+/i, "")
    .replace(/^(?:remind me to|don't forget to|please|can you|i need to|we should|idea:|quick idea[^:]*:|meeting note[^:]*:|project spec[^:]*:|plot a (?:bar|line|pie) chart (?:of|comparing)|show a (?:bar|line|pie) chart of|draw a (?:workflow|flowchart|diagram) (?:for|of)|create a table of|want to read)\s*/i, "")
    .replace(/[.!?]+$/, "")
    .trim();
  const words = stripped.split(/\s+/).filter(Boolean).slice(0, 7);
  let title = words.join(" ");
  if (!title) {
    title = `${intent[0].toUpperCase()}${intent.slice(1)} Capture`;
  }
  title = title.replace(/[,:;]+$/, "");
  return title[0].toUpperCase() + title.slice(1);
}

function extractActionItems(text, intent, dueDate) {
  const items = [];
  const clauses = text
    .replace(/^(?:uh+|um+|okay+|so+|hey+|oh+|wait,?\s*)+/i, "")
    .split(/\s+and\s+(?:also\s+)?|,\s*|\.\s+|;\s+|—\s*/i)
    .map((c) => c.trim().replace(/[.!?]+$/, ""))
    .filter((c) => c.length > 8 && c.length < 110);

  if (intent === "reminder") {
    for (const c of clauses.slice(0, 3)) {
      const cleaned = c.replace(/^(?:remind me to|don't forget to|remember to|need to|i need to|gotta|make sure to)\s+/i, "").trim();
      if (cleaned.length > 5) items.push(cleaned[0].toUpperCase() + cleaned.slice(1));
    }
    if (items.length === 0 && dueDate) items.push(`Follow up (${dueDate})`);
  } else if (intent === "note" || intent === "spec") {
    const actionable = clauses.filter((c) =>
      /\b(need|should|will|must|agreed|follow up|add|build|update|ship|test|defer|document|define|include|create|fix|read|take notes)\b/i.test(c)
    );
    for (const c of actionable.slice(0, 3)) {
      items.push(c[0].toUpperCase() + c.slice(1));
    }
  } else if (intent === "idea") {
    items.push(`Validate feasibility of: ${makeTitle(text, intent)}`);
  } else if (intent === "chart") {
    items.push("Review generated visualization and export to Markdown vault");
  }
  return items.slice(0, 4);
}

function buildMicroTasks(actionItems, intent, title, defaultSprint = 15) {
  const prefix = `mt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const source = actionItems.length > 0 ? actionItems : [`Focus block: ${title}`];
  return source.slice(0, 4).map((item, idx) => {
    const lower = item.toLowerCase();
    const needsDeep = /\b(build|write|draft|design|rehearse|form|ds-160|audit|analyze|compare|spec|read|implement|prototype)\b/.test(lower);
    const duration_min = needsDeep || defaultSprint === 30 ? 30 : 15;
    const energy = /\b(build|design|rehearse|ds-160|audit|analyze|implement|prototype)\b/.test(lower)
      ? "high"
      : /\b(draft|review|read|prepare|schedule|notes|explore|validate)\b/.test(lower)
        ? "medium"
        : "low";
    const resolvedEnergy = intent === "idea" && energy === "low" ? "medium" : energy;
    const hp_tier = duration_min === 30 && resolvedEnergy === "high"
      ? "high"
      : resolvedEnergy === "low"
        ? "low"
        : "medium";
    const xp = hp_tier === "high" ? 90 : hp_tier === "medium" ? 45 : 25;
    return {
      id: `${prefix}-${idx + 1}`,
      title: item,
      duration_min,
      energy: resolvedEnergy,
      hp_tier,
      xp,
      done: false,
    };
  });
}

export function deterministicMockRoute(transcript, context = {}) {
  const text = String(transcript || "").trim();
  const lower = text.toLowerCase();
  const dueDate = extractDueDate(text);
  const projectTag = inferProjectTag(lower);
  const domain = inferDomain(lower, context.user_profile);
  const projectName = inferProjectName(lower, context.existing_projects || []);
  const relatedTags = extractRelatedTags(lower);

  const hasMermaidCue = /\b(flowchart|workflow diagram|mermaid|architecture diagram|state diagram|draw a (?:diagram|flow|flowchart)|sequence diagram|pipeline diagram)\b/i.test(lower);
  const hasChartCue = /\b(bar chart|line chart|pie chart|plot|graph|chart|histogram|funnel|breakdown|table comparing|structured table|metrics table|create a table|make a table|visualize|comparison table)\b/i.test(lower);
  const hasSpecCue = /\b(project spec|technical spec|prd|specification|requirements|api contract|mvp scope|acceptance criteria|v1 spec|architecture spec)\b/i.test(lower);
  const hasNoteCue = /\b(meeting note|notes? from|sync with|standup|1:1|retro|debrief|call with|interview note|client call|summary of our|agreed on|action items from)\b/i.test(lower);
  const hasReminderCue = /\b(remind me|don't forget|remember to|schedule|book a|calendar|todo|to-do|follow up with|ping|send .* by|submit .* by|renew|buy |pick up|deadline|due |gotta call|need to send|need to submit|need to reply|email .* tomorrow|call .* tomorrow|need to prepare|file for)\b/i.test(lower);
  const hasIdeaCue = /\b(idea|what if|crazy thought|brainstorm|concept|would be cool|feature pitch|thought while|hypothesis|experiment|maybe we should build|how about)\b/i.test(lower);

  let intent = "idea";
  let confidence = 0.78;
  let mermaidOrChart = null;

  if (hasMermaidCue) {
    intent = "chart";
    confidence = 0.94;
    mermaidOrChart = {
      type: "mermaid",
      title: makeTitle(text, "chart"),
      mermaid: extractMermaidFlow(text),
    };
  } else if (hasChartCue) {
    intent = "chart";
    const pairs = extractNumericPairs(text);
    const chartType = /\bline chart|trend|over time|across sprints|monthly trend\b/i.test(lower)
      ? "line"
      : /\bpie chart|share|percentage|allocation|split\b/i.test(lower)
        ? "pie"
        : /\btable\b/i.test(lower)
          ? "table"
          : "bar";
    confidence = pairs.length >= 2 ? 0.95 : 0.84;

    if (chartType === "table") {
      mermaidOrChart = {
        type: "table",
        title: makeTitle(text, "chart"),
        columns: ["Item", "Value"],
        rows:
          pairs.length >= 2
            ? pairs.map((p) => [p.label, p.value])
            : [
                ["Option A", "Low cost"],
                ["Option B", "High speed"],
              ],
      };
    } else {
      mermaidOrChart = {
        type: chartType,
        title: makeTitle(text, "chart"),
        data:
          pairs.length >= 2
            ? pairs
            : [
                { label: "Item A", value: 40 },
                { label: "Item B", value: 65 },
                { label: "Item C", value: 25 },
              ],
      };
    }
  } else if (hasSpecCue) {
    intent = "spec";
    confidence = 0.91;
  } else if (hasNoteCue) {
    intent = "note";
    confidence = 0.92;
  } else if (hasReminderCue || (dueDate && /\b(send|call|email|submit|review|finish|pay|renew|book|ping|ship|publish|buy|check|test|prepare|print)\b/i.test(lower))) {
    intent = "reminder";
    confidence = dueDate ? 0.95 : 0.88;
  } else if (hasIdeaCue) {
    intent = "idea";
    confidence = 0.91;
  } else if (dueDate) {
    intent = "reminder";
    confidence = 0.82;
  } else if (text.split(/\s+/).length >= 18) {
    intent = "note";
    confidence = 0.72;
  }

  if (hasReminderCue && hasIdeaCue) {
    confidence = Math.min(confidence, 0.74);
  }

  const title = makeTitle(text, intent);
  const summary = text.length > 180 ? `${text.slice(0, 177).trim()}...` : text;
  const actionItems = extractActionItems(text, intent, dueDate);
  const microTasks = buildMicroTasks(
    actionItems,
    intent,
    title,
    context.user_profile?.default_sprint_min || 15
  );

  const candidate = {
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
    mermaid_or_chart_data: mermaidOrChart,
    confidence: Number(confidence.toFixed(2)),
  };

  const validated = ThoughtRouteSchema.parse(candidate);
  return {
    ...validated,
    provider: "demo",
    raw_transcript: text,
    source_url: context.source_url || null,
    source_title: context.source_title || null,
  };
}

async function routeWithGemini(transcript, context = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const profileBlock = context.user_profile
    ? `\nUser Life Profile: ${JSON.stringify(context.user_profile)}`
    : "";
  const projectsBlock = context.existing_projects?.length
    ? `\nExisting Projects (reuse if matching): ${context.existing_projects.join(", ")}`
    : "";
  const prompt = `${SYSTEM_PROMPT}${profileBlock}${projectsBlock}\nContext URL: ${context.source_url || "none"}\nTranscript:\n${transcript}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Gemini API error (${response.status}): ${errText}`);
  }

  const json = await response.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  const validated = parseRouterJson(rawText);
  return {
    ...validated,
    provider: `gemini:${model}`,
    raw_transcript: transcript,
    source_url: context.source_url || null,
    source_title: context.source_title || null,
    usage: json?.usageMetadata || null,
  };
}

async function routeWithOllama(transcript, context = {}) {
  const baseUrl = (process.env.OLLAMA_URL || "http://localhost:11434").replace(/\/$/, "");
  const model = process.env.OLLAMA_MODEL || "llama3.2";
  const prompt = `${SYSTEM_PROMPT}\n\nTranscript:\n${transcript}`;

  const response = await fetch(`${baseUrl}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      prompt,
      format: "json",
      stream: false,
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama error (${response.status})`);
  }

  const json = await response.json();
  const validated = parseRouterJson(json.response || "");
  return {
    ...validated,
    provider: `ollama:${model}`,
    raw_transcript: transcript,
    source_url: context.source_url || null,
    source_title: context.source_title || null,
  };
}

export async function routeThought(transcript, options = {}) {
  const started = performance.now();
  const context = {
    source_url: options.source_url,
    source_title: options.source_title,
    user_profile: options.user_profile,
    existing_projects: options.existing_projects || [],
  };

  const envDemo = process.env.DEMO_MODE !== "false";
  const forceDemo = options.provider === "demo" || options.demoMode === true;
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY);

  let result;
  let fallbackUsed = false;

  if (forceDemo || (options.provider === "auto" && (envDemo || !hasGeminiKey))) {
    result = deterministicMockRoute(transcript, context);
  } else if (options.provider === "gemini" || (options.provider === "auto" && hasGeminiKey)) {
    try {
      result = await routeWithGemini(transcript, context);
    } catch {
      fallbackUsed = true;
      try {
        result = await routeWithOllama(transcript, context);
      } catch {
        result = deterministicMockRoute(transcript, context);
      }
    }
  } else if (options.provider === "ollama") {
    try {
      result = await routeWithOllama(transcript, context);
    } catch {
      fallbackUsed = true;
      result = deterministicMockRoute(transcript, context);
    }
  } else {
    result = deterministicMockRoute(transcript, context);
  }

  const latencyMs = Number((performance.now() - started).toFixed(2));
  return {
    ...result,
    latency_ms: latencyMs,
    fallback_used: fallbackUsed,
    id: `thought-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    created_at: new Date().toISOString(),
  };
}
