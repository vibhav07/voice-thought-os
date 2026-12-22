import type { MicroTask, Thought } from "../types";

const MERGE_STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "your", "about",
  "need", "want", "will", "have", "make", "work", "build", "create", "finish",
  "finalize", "complete", "book", "pack", "send", "call", "email", "check",
  "review", "update", "write", "plan", "prep", "prepare", "setup", "set",
  "task", "tasks", "item", "items", "note", "notes", "idea", "ideas",
  "reminder", "general", "inbox", "today", "tomorrow", "friday", "monday",
  "next", "week", "month", "more", "some", "also", "just", "quick",
]);

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function topicTokens(input: string): Set<string> {
  const words = normalizeText(input).split(" ");
  const out = new Set<string>();
  for (const w of words) {
    if (w.length >= 4 && !MERGE_STOP_WORDS.has(w)) {
      out.add(w);
    }
  }
  return out;
}

function isGenericProject(name?: string): boolean {
  if (!name) return true;
  const norm = normalizeText(name);
  return (
    norm === "" ||
    norm === "general" ||
    norm === "general inbox" ||
    norm === "offline capture" ||
    norm === "work tasks" ||
    norm === "personal errands"
  );
}

/**
 * Finds the best existing card to merge an incoming thought/update into,
 * or returns null when the incoming thought should create a new card.
 */
export function findMergeTarget(
  incoming: Thought,
  existingThoughts: Thought[]
): Thought | null {
  if (existingThoughts.length === 0) return null;

  // 1. Explicit LLM-selected merge target ID
  if (incoming.merge_into_thought_id) {
    const direct = existingThoughts.find(
      (t) => t.id === incoming.merge_into_thought_id
    );
    if (direct && (direct.intent === "chart") === (incoming.intent === "chart")) {
      return direct;
    }
  }

  // Never merge chart cards into non-chart cards or vice versa
  const candidates = existingThoughts.filter(
    (t) => (t.intent === "chart") === (incoming.intent === "chart")
  );
  if (candidates.length === 0) return null;

  const incProjNorm = normalizeText(incoming.project_name || "");
  const incTagNorm = normalizeText(incoming.project_tag || "");
  const incTokens = topicTokens(`${incoming.title} ${incoming.project_name || ""} ${incoming.project_tag || ""}`);

  let best: { thought: Thought; score: number } | null = null;

  for (const cand of candidates) {
    let score = 0;
    const candProjNorm = normalizeText(cand.project_name || "");
    const candTagNorm = normalizeText(cand.project_tag || "");

    if (!isGenericProject(incoming.project_name) && candProjNorm === incProjNorm) {
      score += 5;
    }
    if (!isGenericProject(incoming.project_tag) && candTagNorm === incTagNorm) {
      score += 4;
    }

    const candTokens = topicTokens(`${cand.title} ${cand.project_name || ""} ${cand.project_tag || ""}`);
    let shared = 0;
    for (const tok of incTokens) {
      if (candTokens.has(tok)) shared += 1;
    }
    if (shared >= 2) {
      score += shared * 2;
    }

    // Require strong confidence to merge (exact project/tag match, or >=2 shared topic tokens)
    if (score >= 4 && (!best || score > best.score)) {
      best = { thought: cand, score };
    }
  }

  return best ? best.thought : null;
}

function isDuplicateText(candidate: string, existingList: string[]): boolean {
  const norm = normalizeText(candidate);
  if (!norm || norm.length < 3) return true;
  return existingList.some((ex) => {
    const exNorm = normalizeText(ex);
    return exNorm === norm || (norm.length >= 10 && exNorm.includes(norm)) || (exNorm.length >= 10 && norm.includes(exNorm));
  });
}

/**
 * Merges an incoming update/thought into an existing Thought card in place,
 * deduplicating action items and Dopamine Cookies while preserving checked state.
 */
export function mergeThoughtIntoExisting(
  target: Thought,
  incoming: Thought
): { merged: Thought; addedCookies: number; addedActions: number } {
  const existingActions = target.action_items || [];
  const nextActions = [...existingActions];
  let addedActions = 0;

  for (const item of incoming.action_items || []) {
    if (!isDuplicateText(item, nextActions)) {
      nextActions.push(item);
      addedActions += 1;
    }
  }

  const existingCookies = target.micro_tasks || [];
  const existingCookieTitles = existingCookies.map((m) => m.title);
  const nextCookies: MicroTask[] = [...existingCookies];
  let addedCookies = 0;
  const ts = Date.now();

  for (const mt of incoming.micro_tasks || []) {
    if (!isDuplicateText(mt.title, existingCookieTitles)) {
      nextCookies.push({
        ...mt,
        id: `mt-merge-${ts}-${addedCookies + 1}-${Math.random().toString(36).slice(2, 5)}`,
        done: false,
      });
      existingCookieTitles.push(mt.title);
      addedCookies += 1;
    }
  }

  // Merge tags (unique, max 5)
  const tagSet = new Set<string>([
    ...(target.related_tags || []),
    ...(incoming.related_tags || []),
  ]);
  const nextTags = Array.from(tagSet).slice(0, 5);

  // Append summary update if meaningful and not redundant
  let nextSummary = target.summary;
  const incSummary = (incoming.summary || "").trim();
  if (
    incSummary &&
    !normalizeText(target.summary).includes(normalizeText(incSummary)) &&
    normalizeText(incSummary) !== normalizeText(target.title)
  ) {
    const combined = `${target.summary.replace(/[.!?]+$/, "")}. Update: ${incSummary}`;
    nextSummary = combined.length > 320 ? `${combined.slice(0, 317).trim()}...` : combined;
  }

  // Keep raw transcript trail on the card
  const incRaw = (incoming.raw_transcript || "").trim();
  const nextRaw =
    incRaw && !normalizeText(target.raw_transcript || "").includes(normalizeText(incRaw))
      ? `${target.raw_transcript || target.title}\n• Update: ${incRaw}`
      : target.raw_transcript;

  const merged: Thought = {
    ...target,
    summary: nextSummary,
    action_items: nextActions,
    micro_tasks: nextCookies,
    related_tags: nextTags,
    due_date: incoming.due_date || target.due_date,
    raw_transcript: nextRaw,
    provider: incoming.provider || target.provider,
  };

  return { merged, addedCookies, addedActions };
}
