import type { LifeProfile, Thought } from "../types";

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
  if (!res.ok) {
    throw new Error(`Routing failed (${res.status})`);
  }
  return (await res.json()) as Thought;
}

export async function pushToGoogleWorkspace(
  thought: Thought,
  demoMode: boolean
): Promise<{ status: string; target: string; message?: string }> {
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
