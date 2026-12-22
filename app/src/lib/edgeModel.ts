import type { IntentType, LifeProfile, MicroTask, Thought } from "../types";
import { localRouteThought, localRouteTranscriptMulti } from "./localRouter";

export type EdgeModelStatus = "idle" | "downloading" | "ready" | "error";

export interface EdgeModelState {
  status: EdgeModelStatus;
  progress: number;
  message: string;
  device?: "webgpu" | "wasm";
}

export const EDGE_MODEL_ID = "Qwen/Qwen2.5-0.5B-Instruct";

type TextGenPipeline = (
  messages: { role: string; content: string }[],
  options?: Record<string, unknown>
) => Promise<unknown>;

let modelState: EdgeModelState = {
  status: "idle",
  progress: 0,
  message: "Not downloaded (~350 MB one-time cache)",
};

let generatorInstance: TextGenPipeline | null = null;
let loadPromise: Promise<boolean> | null = null;
const listeners = new Set<(state: EdgeModelState) => void>();

function emitState(next: EdgeModelState): void {
  modelState = next;
  listeners.forEach((cb) => cb(modelState));
}

export function getEdgeModelState(): EdgeModelState {
  return modelState;
}

export function subscribeEdgeModelState(
  cb: (state: EdgeModelState) => void
): () => void {
  listeners.add(cb);
  cb(modelState);
  return () => {
    listeners.delete(cb);
  };
}

export function isEdgeModelReady(): boolean {
  return modelState.status === "ready" && generatorInstance !== null;
}

async function detectDevice(): Promise<"webgpu" | "wasm"> {
  try {
    const nav = navigator as Navigator & {
      gpu?: { requestAdapter: () => Promise<unknown | null> };
    };
    if (nav.gpu) {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) return "webgpu";
    }
  } catch {
    // Fall back to WASM
  }
  return "wasm";
}

export async function preloadEdgeModel(): Promise<boolean> {
  if (isEdgeModelReady()) return true;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const device = await detectDevice();
      emitState({
        status: "downloading",
        progress: 2,
        message: `Loading Qwen2.5-0.5B (${device.toUpperCase()})…`,
        device,
      });

      const transformers = await import("@huggingface/transformers");
      const pipeFactory = transformers.pipeline as unknown as (
        task: string,
        model: string,
        options?: Record<string, unknown>
      ) => Promise<TextGenPipeline>;

      const fileProgress = new Map<string, number>();

      generatorInstance = await pipeFactory("text-generation", EDGE_MODEL_ID, {
        dtype: "q4",
        device,
        progress_callback: (info: {
          status?: string;
          file?: string;
          progress?: number;
        }) => {
          if (info.status === "progress" && typeof info.progress === "number") {
            const key = info.file || "model";
            fileProgress.set(key, Math.min(100, Math.max(0, info.progress)));
            const values = Array.from(fileProgress.values());
            const avg = Math.round(
              values.reduce((acc, v) => acc + v, 0) / Math.max(1, values.length)
            );
            emitState({
              status: "downloading",
              progress: Math.max(5, Math.min(98, avg)),
              message: `Downloading ${device.toUpperCase()} Qwen2.5-0.5B · ${avg}%`,
              device,
            });
          } else if (info.status === "initiate" && info.file) {
            emitState({
              status: "downloading",
              progress: modelState.progress || 4,
              message: `Fetching ${info.file.split("/").pop() || "weights"}…`,
              device,
            });
          }
        },
      });

      emitState({
        status: "ready",
        progress: 100,
        message: `Qwen2.5-0.5B ready (${device.toUpperCase()})`,
        device,
      });
      return true;
    } catch (err) {
      generatorInstance = null;
      const msg =
        err instanceof Error
          ? err.message
          : "Could not initialize local Qwen2.5-0.5B model on this device.";
      emitState({
        status: "error",
        progress: 0,
        message: msg.slice(0, 110),
      });
      return false;
    } finally {
      loadPromise = null;
    }
  })();

  return loadPromise;
}

interface CompactEdgeItem {
  title?: string;
  summary?: string;
  domain?: string;
  project_name?: string;
  intent?: string;
  due_date?: string | null;
  steps?: string[];
}

function parseEdgeItemsRecovering(generatedText: string): CompactEdgeItem[] {
  const cleaned = generatedText
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();

  // Attempt clean array parse
  const arrStart = cleaned.indexOf("[");
  const arrEnd = cleaned.lastIndexOf("]");
  if (arrStart !== -1 && arrEnd > arrStart) {
    try {
      const parsed = JSON.parse(cleaned.slice(arrStart, arrEnd + 1));
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((x) => x && typeof x === "object") as CompactEdgeItem[];
      }
    } catch {
      // Fall through to per-object recovery
    }
  }

  // Attempt wrapper object parse
  const objStart = cleaned.indexOf("{");
  const objEnd = cleaned.lastIndexOf("}");
  if (objStart !== -1 && objEnd > objStart) {
    try {
      const parsed = JSON.parse(cleaned.slice(objStart, objEnd + 1));
      if (Array.isArray(parsed?.thoughts) && parsed.thoughts.length > 0) {
        return parsed.thoughts as CompactEdgeItem[];
      }
      if (parsed?.title) return [parsed as CompactEdgeItem];
    } catch {
      // Fall through to regex per-item recovery
    }
  }

  // Per-item recovery: extract any complete {...} JSON object from truncated output
  const recovered: CompactEdgeItem[] = [];
  const matches = cleaned.match(/\{[^{}]*"title"\s*:\s*"[^"]+"[^{}]*\}/g) || [];
  for (const snippet of matches) {
    try {
      const obj = JSON.parse(snippet) as CompactEdgeItem;
      if (obj.title && obj.title.trim().length > 1) recovered.push(obj);
    } catch {
      // Skip malformed item
    }
  }
  return recovered;
}

function buildModelCookies(steps: string[], ts: number, idx: number): MicroTask[] {
  return steps
    .filter((s) => typeof s === "string" && s.trim().length > 3)
    .slice(0, 3)
    .map((s, sIdx) => ({
      id: `mt-qwen-${ts}-${idx}-${sIdx + 1}`,
      title: s.trim(),
      duration_min: 15,
      energy: sIdx === 0 ? "low" : "medium",
      hp_tier: sIdx === 0 ? "low" : "medium",
      xp: sIdx === 0 ? 25 : 45,
      done: false,
    }));
}

export async function routeWithEdgeModel(
  transcript: string,
  options: {
    user_profile?: LifeProfile;
    existing_projects?: string[];
    source_url?: string;
    recording_id?: string;
  } = {}
): Promise<Thought[]> {
  const ts = Date.now();
  const recordingId =
    options.recording_id || `rec-${ts}-${Math.random().toString(36).slice(2, 6)}`;

  if (!isEdgeModelReady() || !generatorInstance) {
    return localRouteTranscriptMulti(transcript, { ...options, recording_id: recordingId }).map(
      (t) => ({ ...t, provider: "on-device-fallback" })
    );
  }

  const started = performance.now();
  const projectsHint = options.existing_projects?.length
    ? ` Reuse matching existing projects: ${options.existing_projects.slice(0, 8).join(", ")}.`
    : "";

  // Compact 1-shot worked JSON example drastically improves Qwen2.5-0.5B accuracy
  const messages = [
    {
      role: "system",
      content:
        'You split a voice transcript into separate structured tasks and rewrite each with a clean title, 1-sentence summary, and 2 short steps. Reply ONLY with a JSON array.' +
        projectsHint,
    },
    {
      role: "user",
      content: "buy milk, prep Q2 deck by Friday",
    },
    {
      role: "assistant",
      content:
        '[{"title":"Buy Milk","summary":"Pick up milk on the next grocery run.","domain":"personal","project_name":"Personal Ops & Admin","intent":"reminder","due_date":null,"steps":["Add milk to grocery list","Pick up milk from store"]},{"title":"Prepare Q2 Deck","summary":"Draft and polish slides for Q2 review before Friday.","domain":"work","project_name":"Q1 Product Roadmap","intent":"reminder","due_date":"Friday","steps":["Outline key Q2 slide topics","Draft metrics and finalize deck"]}]',
    },
    {
      role: "user",
      content: transcript,
    },
  ];

  try {
    const output = await generatorInstance(messages, {
      max_new_tokens: 480,
      temperature: 0.1,
      do_sample: false,
      return_full_text: false,
    });

    const first = Array.isArray(output) ? output[0] : output;
    const generated = (first as { generated_text?: unknown })?.generated_text;
    let rawText = "";
    if (typeof generated === "string") {
      rawText = generated;
    } else if (Array.isArray(generated) && generated.length > 0) {
      const last = generated[generated.length - 1] as { content?: string };
      rawText = String(last?.content || "");
    }

    const parsedItems = parseEdgeItemsRecovering(rawText);
    if (parsedItems.length === 0) {
      return localRouteTranscriptMulti(transcript, { ...options, recording_id: recordingId }).map(
        (t) => ({ ...t, provider: "on-device-fallback" })
      );
    }

    const latencyMs = Number((performance.now() - started).toFixed(2));
    const knownProjects = [...(options.existing_projects || [])];
    const validIntents = new Set<IntentType>(["idea", "reminder", "note", "chart", "spec"]);

    return parsedItems
      .filter((item) => item && typeof item.title === "string" && item.title.trim().length > 1)
      .slice(0, 10)
      .map((item, idx) => {
        const title = item.title!.trim();
        const enriched = localRouteThought(title, {
          ...options,
          existing_projects: knownProjects,
          recording_id: recordingId,
          recording_transcript: transcript,
        });
        const projectName =
          item.project_name?.trim() || enriched.project_name || "General Inbox";
        if (!knownProjects.some((p) => p.toLowerCase() === projectName.toLowerCase())) {
          knownProjects.push(projectName);
        }
        const intent = validIntents.has(item.intent as IntentType)
          ? (item.intent as IntentType)
          : enriched.intent;
        const domain =
          item.domain === "work" || item.domain === "personal"
            ? item.domain
            : enriched.domain;
        const modelSteps = Array.isArray(item.steps) ? item.steps : [];
        const microTasks =
          modelSteps.length >= 1
            ? buildModelCookies(modelSteps, ts, idx)
            : enriched.micro_tasks;

        return {
          ...enriched,
          id: `thought-qwen-${ts}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
          title: title[0].toUpperCase() + title.slice(1),
          summary:
            typeof item.summary === "string" && item.summary.trim().length > 6
              ? item.summary.trim()
              : enriched.summary,
          action_items: modelSteps.length >= 1 ? modelSteps : enriched.action_items,
          micro_tasks: microTasks,
          intent,
          domain,
          project_name: projectName,
          due_date: item.due_date ?? enriched.due_date,
          raw_transcript: title,
          recording_id: recordingId,
          recording_transcript: transcript,
          provider: "edge-qwen2.5",
          latency_ms: latencyMs,
        };
      });
  } catch {
    return localRouteTranscriptMulti(transcript, { ...options, recording_id: recordingId }).map(
      (t) => ({ ...t, provider: "on-device-fallback" })
    );
  }
}
