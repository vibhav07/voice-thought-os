import type { ExistingThoughtRef, LifeProfile, Thought } from "../types";
import {
  getSavedGeminiKey,
  localRouteTranscriptMulti,
  routeWithGeminiDirectMulti,
} from "./localRouter";
import { isEdgeModelReady, routeWithEdgeModel } from "./edgeModel";
import { invokeSupabaseRouteEdge, isSupabaseConfigured } from "./supabase";

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) || "";
const AI_ENGINE_KEY = "thoughtos_ai_engine";

export type AiEngineMode = "auto" | "supabase-edge" | "edge-local" | "instant";

export function getAiEngine(): AiEngineMode {
  try {
    const val = window.localStorage.getItem(AI_ENGINE_KEY);
    if (val === "auto" || val === "supabase-edge" || val === "edge-local" || val === "instant") {
      return val;
    }
  } catch {
    // Ignore storage errors
  }
  return "auto";
}

export function setAiEngine(mode: AiEngineMode): void {
  try {
    window.localStorage.setItem(AI_ENGINE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

export interface HealthResponse {
  ok: boolean;
  demo_mode: boolean;
  providers: {
    gemini_configured: boolean;
    ollama_url: string;
    google_webhook_configured: boolean;
  };
}

export async function fetchHealth(): Promise<HealthResponse | null> {
  // On static hosts (GitHub Pages) avoid noisy 404 console logs unless VITE_API_BASE is set
  if (!API_BASE && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
    return null;
  }
  try {
    const res = await fetch(`${API_BASE}/api/health`);
    if (!res.ok) return null;
    return (await res.json()) as HealthResponse;
  } catch {
    return null;
  }
}

export async function fetchDemoSamples(): Promise<{
  samples: Thought[];
  simulate_transcripts: string[];
} | null> {
  if (!API_BASE && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
    return null;
  }
  try {
    const res = await fetch(`${API_BASE}/api/demo/samples`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function routeTranscriptMulti(
  transcript: string,
  options: {
    demoMode: boolean;
    source_url?: string;
    user_profile?: LifeProfile;
    existing_projects?: string[];
    existing_thoughts?: ExistingThoughtRef[];
    recording_id?: string;
  }
): Promise<Thought[]> {
  const mode = getAiEngine();
  const isLocalHost =
    window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
  const directKey = getSavedGeminiKey();
  const recordingId =
    options.recording_id || `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const opts = { ...options, recording_id: recordingId };

  const stamp = (items: Thought[]) =>
    items.map((item) => ({
      ...item,
      recording_id: item.recording_id || recordingId,
      recording_transcript: item.recording_transcript || transcript,
    }));

  // Explicit Instant mode (offline deterministic multi-clause structurer)
  if (mode === "instant") {
    return stamp(localRouteTranscriptMulti(transcript, opts));
  }

  // Explicit Local Edge AI mode (in-browser Qwen2.5-0.5B)
  if (mode === "edge-local") {
    if (isEdgeModelReady()) {
      return stamp(await routeWithEdgeModel(transcript, opts));
    }
    return stamp(
      localRouteTranscriptMulti(transcript, opts).map((t) => ({
        ...t,
        provider: "on-device-fallback",
      }))
    );
  }

  // Explicit Supabase Edge Function mode
  if (mode === "supabase-edge") {
    if (isSupabaseConfigured) {
      const edgeRes = await invokeSupabaseRouteEdge(transcript, opts);
      if (edgeRes && edgeRes.length > 0) return stamp(edgeRes);
    }
    if (directKey) {
      try {
        return stamp(await routeWithGeminiDirectMulti(transcript, directKey, opts));
      } catch {
        // Fall through to instant structurer
      }
    }
    return stamp(
      localRouteTranscriptMulti(transcript, opts).map((t) => ({
        ...t,
        provider: "on-device-fallback",
      }))
    );
  }

  // Auto mode priority:
  // 1. Supabase Edge Function (if configured & deployed)
  if (isSupabaseConfigured) {
    const edgeRes = await invokeSupabaseRouteEdge(transcript, opts);
    if (edgeRes && edgeRes.length > 0) return stamp(edgeRes);
  }

  // 2. Saved on-device Gemini free-tier key
  if (directKey) {
    try {
      return stamp(await routeWithGeminiDirectMulti(transcript, directKey, opts));
    } catch {
      // Fall through cleanly
    }
  }

  // 3. Downloaded in-browser Qwen2.5-0.5B edge model
  if (isEdgeModelReady()) {
    return stamp(await routeWithEdgeModel(transcript, opts));
  }

  // 4. Local backend proxy when running on localhost
  if (API_BASE || isLocalHost) {
    try {
      const res = await fetch(`${API_BASE}/api/route`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript,
          demoMode: options.demoMode,
          provider: options.demoMode ? "demo" : "auto",
          source_url: options.source_url,
          user_profile: options.user_profile,
          existing_projects: options.existing_projects || [],
        }),
      });
      if (res.ok) {
        const single = (await res.json()) as Thought;
        return stamp([single]);
      }
    } catch {
      // Fall through to instant structurer
    }
  }

  // 5. Instant offline generative structurer (always works in <2 ms)
  return stamp(localRouteTranscriptMulti(transcript, opts));
}

export async function routeTranscript(
  transcript: string,
  options: {
    demoMode: boolean;
    source_url?: string;
    user_profile?: LifeProfile;
    existing_projects?: string[];
  }
): Promise<Thought> {
  const results = await routeTranscriptMulti(transcript, options);
  return results[0];
}

export async function pushToGoogleWorkspace(
  thought: Thought,
  demoMode: boolean
): Promise<{ status: string; target: string; message?: string }> {
  const isLocalHost =
    window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
  if (!API_BASE && !isLocalHost) {
    return {
      status: "simulated",
      target: thought.intent === "reminder" ? "Google Tasks / Calendar" : "Google Docs",
      message: "Demo mode: simulated Google Workspace sync (use Invite .ics for live calendar)",
    };
  }
  const res = await fetch(`${API_BASE}/api/sync/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ thought, demoMode }),
  });
  if (!res.ok) {
    throw new Error(`Google sync failed (${res.status})`);
  }
  return await res.json();
}
