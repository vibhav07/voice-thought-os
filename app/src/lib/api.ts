import type { LifeProfile, Thought } from "../types";
import {
  getSavedGeminiKey,
  localRouteThought,
  routeWithGeminiDirect,
} from "./localRouter";

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) || "";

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

export async function routeTranscript(
  transcript: string,
  options: {
    demoMode: boolean;
    source_url?: string;
    user_profile?: LifeProfile;
    existing_projects?: string[];
  }
): Promise<Thought> {
  const isLocalHost =
    window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";

  // 1. If user saved a free-tier Gemini API key on-device, call Gemini directly from phone/browser
  const directKey = getSavedGeminiKey();
  if (directKey) {
    try {
      return await routeWithGeminiDirect(transcript, directKey, options);
    } catch {
      // Fall through cleanly to backend or on-device router
    }
  }

  // 2. If running locally (or explicit VITE_API_BASE is configured), hit backend proxy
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
      if (res.ok) return (await res.json()) as Thought;
    } catch {
      // Fall through to on-device router
    }
  }

  // 3. Zero-server, zero-cost on-device router (works offline on GitHub Pages / mobile PWA)
  return localRouteThought(transcript, options);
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
