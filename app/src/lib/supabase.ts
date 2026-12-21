import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { GamificationStats, Thought, UserPreferences } from "../types";

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || "";
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || "";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export interface CloudUserState {
  thoughts: Thought[];
  preferences: UserPreferences | null;
  onboarded: boolean;
  gamification: GamificationStats | null;
}

export async function fetchCloudState(userId: string): Promise<CloudUserState | null> {
  if (!supabase) return null;
  const [thoughtsRes, prefsRes, statsRes] = await Promise.all([
    supabase
      .from("thoughts")
      .select("payload")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("user_preferences")
      .select("payload, onboarded")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("gamification_stats")
      .select("payload")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  return {
    thoughts: (thoughtsRes.data || []).map((r) => r.payload as Thought),
    preferences: prefsRes.data ? (prefsRes.data.payload as UserPreferences) : null,
    onboarded: Boolean(prefsRes.data?.onboarded),
    gamification: statsRes.data ? (statsRes.data.payload as GamificationStats) : null,
  };
}

export async function upsertCloudThought(userId: string, thought: Thought): Promise<void> {
  if (!supabase) return;
  await supabase.from("thoughts").upsert({
    id: thought.id,
    user_id: userId,
    payload: thought,
    created_at: thought.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });
}

export async function deleteCloudThought(userId: string, thoughtId: string): Promise<void> {
  if (!supabase) return;
  await supabase.from("thoughts").delete().eq("user_id", userId).eq("id", thoughtId);
}

export async function upsertCloudPreferences(
  userId: string,
  prefs: UserPreferences,
  onboarded: boolean
): Promise<void> {
  if (!supabase) return;
  await supabase.from("user_preferences").upsert({
    user_id: userId,
    payload: prefs,
    onboarded,
    updated_at: new Date().toISOString(),
  });
}

export async function upsertCloudStats(
  userId: string,
  stats: GamificationStats
): Promise<void> {
  if (!supabase) return;
  await supabase.from("gamification_stats").upsert({
    user_id: userId,
    payload: stats,
    updated_at: new Date().toISOString(),
  });
}
