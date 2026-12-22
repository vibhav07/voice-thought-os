// Supabase Edge Function: route-thought
// Splits a single messy spoken transcript into 1..N structured ThoughtOS items.
// Provider priority:
//   1. GEMINI_API_KEY / "Gemini API Key" (gemini-flash-lite-latest, default primary)
//   2. GROQ_API_KEY (openai/gpt-oss-20b, fallback)
//   3. Embedded deterministic generative fallback (zero-key safe)

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface LifeProfile {
  primary_role?: string;
  personal_focus?: string;
  peak_energy_window?: string;
  default_sprint_min?: 15 | 30;
  focus_blocker?: string;
}

interface RawThoughtItem {
  intent?: string;
  domain?: string;
  project_name?: string;
  title?: string;
  project_tag?: string;
  summary?: string;
  action_items?: string[];
  micro_tasks?: {
    id?: string;
    title: string;
    duration_min?: number;
    energy?: string;
    hp_tier?: string;
    xp?: number;
    done?: boolean;
  }[];
  related_tags?: string[];
  due_date?: string | null;
  mermaid_or_chart_data?: Record<string, unknown> | null;
  confidence?: number;
  raw_transcript?: string;
  merge_into_thought_id?: string | null;
}

interface ExistingThoughtRef {
  id: string;
  title: string;
  project_name: string;
  domain: string;
  action_items?: string[];
}

const SYSTEM_PROMPT = `You are the ThoughtOS Multi-Thought Intent Router.
A user may speak a single rambling voice note containing MULTIPLE unrelated tasks, ideas, reminders, or notes.
Split distinct items into separate objects inside a STRICT JSON object (no markdown fences, no commentary):
{
  "thoughts": [
    {
      "intent": "idea" | "reminder" | "note" | "chart" | "spec",
      "domain": "work" | "personal",
      "project_name": "Clean Title Case Project Name (reuse matching existing project if related)",
      "title": "concise 3-9 word title",
      "project_tag": "lowercase-kebab-tag",
      "summary": "clear 1 sentence summary",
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
      "due_date": "extracted date string like '24th' or 'tomorrow' or null",
      "mermaid_or_chart_data": null | {
        "type": "bar" | "line" | "pie" | "mermaid" | "table",
        "title": "string",
        "data": [{"label": "string", "value": number}],
        "columns": ["string"],
        "rows": [["string or number"]],
        "mermaid": "valid mermaid flowchart syntax"
      },
      "confidence": 0.0 to 1.0,
      "raw_transcript": "the exact snippet from the user transcript for this item",
      "merge_into_thought_id": "exact existing card id from Existing Cards if this is an update/follow-up, or null if new"
    }
  ]
}
Rules:
- MERGE INTO EXISTING CARDS: If the user is giving an update, follow-up, or extra task for one of the Existing Cards listed below (e.g., an update about US Visa when a US Visa card already exists), set "merge_into_thought_id" to that card's exact "id" and put ONLY the new tasks/updates in "action_items" and "micro_tasks". Only set it to null when the topic is genuinely new.
- ZERO OMISSIONS: Before responding, count EVERY distinct action/topic mentioned in the transcript (even short errands at the very end like "hit the gym" and "buy groceries") and emit a separate thought (or explicit micro_task when tightly grouped) for EVERY single one. Never drop the last items in a list.
- Keep tightly coupled compound phrases together (e.g. "work on depaging and costing" is ONE item).
- Group related travel items (e.g. flight tickets + pack bags) under the same "Travel & Trip Planning" project.
- Classify domain accurately: resume, career, costing, depaging, product demos, specs, team meetings, client deliverables -> "work"; visa/passport, personal travel/trips, gym/fitness, groceries/shopping -> "personal".
- Classify intent accurately: time-bound errands, bookings, bills, deadlines -> "reminder"; building demos, prototypes, new features, creative concepts -> "idea" or "spec"; meeting summaries/call debriefs -> "note"; numeric charts/diagrams -> "chart".
- Do NOT split chart/workflow prompts that list data points (e.g. "plot Q1 10, Q2 20, Q3 30" -> 1 chart item).
- Extract ordinal dates like "24th" and weekdays like "Friday" into due_date.
- Every item gets 1-3 short concrete 15m or 30m Dopamine Cookie micro_tasks (xp: 25 low, 45 medium, 90 high).`;

function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON object found in model response");
  }
  return JSON.parse(cleaned.slice(start, end + 1));
}

function normalizeThought(
  item: RawThoughtItem,
  fallbackTranscript: string,
  provider: string,
  idx: number,
  latencyMs: number
) {
  const validIntents = new Set(["idea", "reminder", "note", "chart", "spec"]);
  const intent = validIntents.has(item.intent || "") ? item.intent : "idea";
  const domain = item.domain === "work" ? "work" : "personal";
  const title = (item.title || fallbackTranscript.slice(0, 48)).trim();
  const ts = Date.now();
  const rawMicro = Array.isArray(item.micro_tasks) ? item.micro_tasks : [];
  const micro_tasks =
    rawMicro.length > 0
      ? rawMicro.slice(0, 4).map((mt, mtIdx) => {
          const duration_min = mt.duration_min === 30 ? 30 : 15;
          const energy =
            mt.energy === "high" || mt.energy === "medium" ? mt.energy : "low";
          const hp_tier =
            mt.hp_tier === "high" || mt.hp_tier === "medium" || mt.hp_tier === "low"
              ? mt.hp_tier
              : energy;
          const xp =
            typeof mt.xp === "number"
              ? mt.xp
              : hp_tier === "high"
                ? 90
                : hp_tier === "medium"
                  ? 45
                  : 25;
          return {
            id: mt.id || `mt-edge-${ts}-${idx}-${mtIdx + 1}`,
            title: mt.title || title,
            duration_min,
            energy,
            hp_tier,
            xp,
            done: false,
          };
        })
      : [
          {
            id: `mt-edge-${ts}-${idx}-1`,
            title: `Start: ${title}`,
            duration_min: 15,
            energy: "low",
            hp_tier: "low",
            xp: 25,
            done: false,
          },
        ];

  return {
    id: `thought-${ts}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    created_at: new Date().toISOString(),
    intent,
    domain,
    project_name: (item.project_name || "General Inbox").trim(),
    title,
    project_tag: (item.project_tag || "general").trim().toLowerCase(),
    summary: (item.summary || item.raw_transcript || fallbackTranscript).trim(),
    action_items: Array.isArray(item.action_items) && item.action_items.length > 0
      ? item.action_items
      : [title],
    micro_tasks,
    related_tags: Array.isArray(item.related_tags) ? item.related_tags.slice(0, 4) : [],
    due_date: item.due_date ?? null,
    mermaid_or_chart_data: item.mermaid_or_chart_data ?? null,
    confidence:
      typeof item.confidence === "number"
        ? Number(item.confidence.toFixed(2))
        : 0.9,
    raw_transcript: (item.raw_transcript || fallbackTranscript).trim(),
    merge_into_thought_id: item.merge_into_thought_id ?? null,
    provider,
    latency_ms: latencyMs,
  };
}

function splitFallback(transcript: string): string[] {
  const clean = transcript.trim();
  if (!clean) return [];
  if (
    /\b(bar chart|line chart|pie chart|plot|graph|chart|flowchart|mermaid|diagram|table comparing|comparison table)\b/i.test(
      clean
    )
  ) {
    return [clean];
  }
  const verbPattern =
    /\s+\band\b\s+(?=(?:build|book|pack|finalize|work|file|call|email|send|buy|schedule|prepare|review|write|fix|update|renew|submit|create|finish|pay|plan|read|check|clean|draft|prep|set up|setup|talk|meet|organize|research)\b)/i;

  return clean
    .replace(/\s+(?:and\s+also|and\s+then|then\s+also|also\s+need\s+to|plus\s+i\s+need\s+to)\s+/gi, "; ")
    .split(/(?:;|\n|\.(?=\s+|$)|,\s+(?:and\s+)?|,\s*)/i)
    .flatMap((part) => part.split(verbPattern))
    .map((p) =>
      p
        .trim()
        .replace(/^(?:and|also|then|plus|uh+|um+|so+|next)\s+/i, "")
        .replace(/[.!?]+$/, "")
        .trim()
    )
    .filter((p) => p.length >= 5 && p.split(/\s+/).length >= 2);
}

function fallbackRoute(
  transcript: string,
  existingProjects: string[],
  latencyMs: number
) {
  const clauses = splitFallback(transcript);
  const items = clauses.length > 0 ? clauses : [transcript.trim()];
  return items.map((clause, idx) => {
    const lower = clause.toLowerCase();
    const isTravel = /\b(trip|ticket|tickets|flight|flights|pack|bags|bag|luggage|hotel|travel|itinerary)\b/.test(lower);
    const isVisa = /\b(visa|passport|ds-160|embassy|immigration|filing|tax|user filing)\b/.test(lower);
    const isResume = /\b(resume|cv|portfolio|interview|job|linkedin)\b/.test(lower);
    const isCosting = /\b(costing|depaging|pricing|invoice|budget|billing|finance)\b/.test(lower);
    const isDemo = /\b(demo|prototype|pitch|showcase|deck|slides)\b/.test(lower);

    let domain: "work" | "personal" = "personal";
    let project_name = existingProjects[0] || "General Inbox";
    let project_tag = "general";

    if (isTravel) {
      domain = "personal";
      project_name = "Travel & Trip Planning";
      project_tag = "travel-trip";
    } else if (isVisa) {
      domain = "personal";
      project_name = "US Visa & Filing";
      project_tag = "us-visa";
    } else if (isResume) {
      domain = "work";
      project_name = "Career & Resume";
      project_tag = "career-resume";
    } else if (isCosting) {
      domain = "work";
      project_name = "Costing & Operations";
      project_tag = "costing-ops";
    } else if (isDemo) {
      domain = "work";
      project_name = "Product Demos";
      project_tag = "product-demos";
    } else if (/\b(work|team|meeting|sync|roadmap|api|spec|prd|client|office|sprint|project)\b/.test(lower)) {
      domain = "work";
      project_name = "Work Tasks";
      project_tag = "work-tasks";
    }

    const dueMatch =
      clause.match(/\b(?:on\s+(?:the\s+)?)?(\d{1,2}(?:st|nd|rd|th)(?:\s+of\s+[a-z]+)?)\b/i) ||
      clause.match(/\b(tomorrow|today|next\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|week))\b/i);
    const due_date = dueMatch ? dueMatch[1].trim() : null;
    const rawCap = clause[0].toUpperCase() + clause.slice(1);
    const title = /^user filing$/i.test(clause)
      ? "Complete User Filing"
      : /^pack bags$/i.test(clause)
        ? "Pack Bags for Trip"
        : /^work on depaging and costing$/i.test(clause)
          ? "Work on Depaging & Costing"
          : /^build a (\d+ demo)$/i.test(clause)
            ? clause.replace(/^build a /i, "Build ")
            : rawCap;
    const dueSuffix = due_date ? ` Target: ${due_date}.` : "";
    const summary = isVisa
      ? `Organize required documents, complete the filing submission, and save confirmation details.${dueSuffix}`
      : isTravel && /ticket|flight/.test(lower)
        ? `Compare travel options, book tickets, and save itinerary confirmation to your calendar.${dueSuffix}`
        : isTravel
          ? `Prepare a packing checklist and pack essentials and travel documents.${dueSuffix}`
          : isResume
            ? `Polish recent achievements and export the finalized ready-to-share resume.${dueSuffix}`
            : isCosting
              ? `Review depaging items, finalize costing inputs, and share breakdown.${dueSuffix}`
              : isDemo
                ? `Outline core demo flow, build working prototype, and test end-to-end.${dueSuffix}`
                : `${domain === "work" ? "Work deliverable" : "Personal action item"}: ${title}.${dueSuffix}`;
    const steps = isVisa
      ? ["Gather required documents and portal details", "Submit filing and save confirmation receipt"]
      : isTravel && /ticket|flight/.test(lower)
        ? ["Compare routes, timings, and fares", "Book tickets and add confirmation to calendar"]
        : isTravel
          ? ["Write quick packing checklist for the trip", "Pack essentials, chargers, and travel docs"]
          : isResume
            ? ["Update latest impact metrics and projects", "Proofread layout and export final PDF"]
            : isCosting
              ? ["Review depaging items and costing inputs", "Finalize costing sheet and share update"]
              : isDemo
                ? ["Outline core demo flow and key screens", "Build working prototype and test end-to-end"]
                : [`Clarify scope & next step for ${title}`, `Complete first focused block on ${title}`];
    const intent = due_date || /\b(book|pack|file|filing|finalize|call|email|send|buy|renew|submit|pay)\b/.test(lower)
      ? "reminder"
      : "idea";

    return normalizeThought(
      {
        intent,
        domain,
        project_name,
        title,
        project_tag,
        summary,
        action_items: steps,
        micro_tasks: steps.map((s, sIdx) => ({
          title: s,
          duration_min: 15,
          energy: sIdx === 0 ? "low" : "medium",
          hp_tier: sIdx === 0 ? "low" : "medium",
          xp: sIdx === 0 ? 25 : 45,
          done: false,
        })),
        due_date,
        confidence: 0.86,
        raw_transcript: clause,
      },
      transcript,
      "supabase-edge-fallback",
      idx,
      latencyMs
    );
  });
}

async function callGroq(prompt: string, apiKey: string): Promise<RawThoughtItem[]> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(6000),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "openai/gpt-oss-20b",
      temperature: 0.1,
      max_tokens: 4096,
      reasoning_effort: "low",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Groq error (${res.status}): ${await res.text()}`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || "";
  const parsed = extractJsonObject(text);
  const arr = Array.isArray(parsed.thoughts) ? parsed.thoughts : [parsed];
  return arr as RawThoughtItem[];
}

async function callGemini(prompt: string, apiKey: string): Promise<RawThoughtItem[]> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;
  const res = await fetch(url, {
    method: "POST",
    signal: AbortSignal.timeout(5500),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${SYSTEM_PROMPT}\n\n${prompt}` }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    }),
  });
  if (!res.ok) throw new Error(`Gemini error (${res.status}): ${await res.text()}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  const parsed = extractJsonObject(text);
  const arr = Array.isArray(parsed.thoughts) ? parsed.thoughts : [parsed];
  return arr as RawThoughtItem[];
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }

  const started = performance.now();
  try {
    const body = await req.json();
    const transcript = String(body?.transcript || "").trim();
    const existingProjects: string[] = Array.isArray(body?.existing_projects)
      ? body.existing_projects.map(String)
      : [];
    const existingThoughts: ExistingThoughtRef[] = Array.isArray(body?.existing_thoughts)
      ? body.existing_thoughts.slice(0, 20)
      : [];
    const userProfile: LifeProfile | undefined = body?.user_profile;

    if (!transcript) {
      return new Response(JSON.stringify({ error: "transcript is required" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const cardsBlock =
      existingThoughts.length > 0
        ? `Existing Cards (set merge_into_thought_id to matching id if this is an update/follow-up):\n${existingThoughts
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

    const promptParts = [
      userProfile ? `User Life Profile: ${JSON.stringify(userProfile)}` : "",
      existingProjects.length > 0
        ? `Existing Projects (reuse if matching): ${existingProjects.join(", ")}`
        : "",
      cardsBlock,
      `Transcript:\n${transcript}`,
    ].filter(Boolean);
    const userPrompt = promptParts.join("\n\n");

    const geminiKey = Deno.env.get("GEMINI_API_KEY") || Deno.env.get("Gemini API Key");
    const groqKey = Deno.env.get("GROQ_API_KEY") || Deno.env.get("Groq API Key");

    // Default primary provider: vaulted Gemini 2.5 Flash-Lite
    if (geminiKey) {
      try {
        const items = await callGemini(userPrompt, geminiKey);
        const latencyMs = Number((performance.now() - started).toFixed(2));
        const thoughts = items.map((item, idx) =>
          normalizeThought(item, transcript, "supabase-edge-gemini", idx, latencyMs)
        );
        return new Response(
          JSON.stringify({ thoughts, provider: "supabase-edge-gemini", latency_ms: latencyMs }),
          { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
        );
      } catch (geminiErr) {
        console.warn("Gemini Edge call failed, falling back:", geminiErr);
      }
    }

    if (groqKey) {
      try {
        const items = await callGroq(userPrompt, groqKey);
        const latencyMs = Number((performance.now() - started).toFixed(2));
        const thoughts = items.map((item, idx) =>
          normalizeThought(item, transcript, "supabase-edge-groq", idx, latencyMs)
        );
        return new Response(
          JSON.stringify({ thoughts, provider: "supabase-edge-groq", latency_ms: latencyMs }),
          { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
        );
      } catch (groqErr) {
        console.warn("Groq Edge call failed, falling back:", groqErr);
      }
    }

    const latencyMs = Number((performance.now() - started).toFixed(2));
    const thoughts = fallbackRoute(transcript, existingProjects, latencyMs);
    return new Response(
      JSON.stringify({
        thoughts,
        provider: "supabase-edge-fallback",
        latency_ms: latencyMs,
      }),
      { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Routing error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }
});
