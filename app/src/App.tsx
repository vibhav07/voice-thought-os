import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Check,
  ChevronDown,
  Car,
  SlidersHorizontal,
  Download,
  Mic,
  Timer,
  Network,
  Sparkles,
  LogOut,
} from "lucide-react";
import {
  createFreshGamification,
  DEFAULT_GAMIFICATION,
  DEFAULT_PREFERENCES,
  FALLBACK_DEMO_THOUGHTS,
  FALLBACK_SIMULATE_TRANSCRIPTS,
  getUserDb,
} from "./db";
import type {
  AppTab,
  ExistingThoughtRef,
  GamificationStats,
  IntentType,
  LifeProfile,
  RawTranscript,
  Thought,
  UserPreferences,
} from "./types";
import {
  fetchDemoSamples,
  fetchHealth,
  pushToGoogleWorkspace,
  routeTranscriptMulti,
} from "./lib/api";
import {
  getActiveSession,
  logoutSession,
  markUserOnboarded,
  type AuthSession,
} from "./lib/auth";
import {
  deleteCloudThought,
  fetchCloudState,
  supabase,
  upsertCloudPreferences,
  upsertCloudStats,
  upsertCloudThought,
} from "./lib/supabase";
import {
  exportAllThoughtsBundle,
  exportRawTranscriptMarkdown,
  exportThoughtMarkdown,
} from "./lib/markdown";
import { downloadCalendarInvite } from "./lib/ics";
import { getCookieMeta, UNLOCK_30M_THRESHOLD } from "./lib/cookie";
import { findMergeTarget, mergeThoughtIntoExisting } from "./lib/mergeThought";
import {
  buildLifeQuestionQueue,
  LIFE_QUESTION_HP_REWARD,
  type LifeQuestionCard,
} from "./lib/lifeQuestions";
import { AuthPortal } from "./components/AuthPortal";
import { OnboardingFlow } from "./components/OnboardingFlow";
import { VoiceCapture } from "./components/VoiceCapture";
import { FocusRings } from "./components/FocusRings";
import { ThoughtCard } from "./components/ThoughtCard";
import { RawTranscriptsView } from "./components/RawTranscriptsView";
import { ThoughtGraph } from "./components/ThoughtGraph";
import { DicePomodoro } from "./components/DicePomodoro";
import { StructureLifeDeck } from "./components/StructureLifeDeck";
import { PreferencesModal } from "./components/PreferencesModal";
import { DriveMode } from "./components/DriveMode";

const INTENT_FILTERS: { id: "all" | IntentType; label: string }[] = [
  { id: "all", label: "All" },
  { id: "idea", label: "Ideas" },
  { id: "reminder", label: "Reminders" },
  { id: "note", label: "Notes" },
  { id: "chart", label: "Charts" },
  { id: "spec", label: "Specs" },
];

const DOCK_TABS: { id: AppTab; label: string; icon: typeof Mic }[] = [
  { id: "inbox", label: "Capture", icon: Mic },
  { id: "dice", label: "Cookies", icon: Timer },
  { id: "life", label: "Life", icon: Sparkles },
  { id: "graph", label: "Graph", icon: Network },
];

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(() => getActiveSession());
  const [recoveryMode, setRecoveryMode] = useState(
    () => typeof window !== "undefined" && window.location.hash.includes("type=recovery")
  );
  const [activeTab, setActiveTab] = useState<AppTab>("inbox");
  const [captureView, setCaptureView] = useState<"ideas" | "raw">("ideas");
  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [recordings, setRecordings] = useState<RawTranscript[]>([]);
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [stats, setStats] = useState<GamificationStats>(DEFAULT_GAMIFICATION);
  const [simulateTranscripts, setSimulateTranscripts] = useState<string[]>(
    FALLBACK_SIMULATE_TRANSCRIPTS
  );
  const [demoMode, setDemoMode] = useState(true);
  const [serverOnline, setServerOnline] = useState(false);
  const [intentFilter, setIntentFilter] = useState<"all" | IntentType>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [isRouting, setIsRouting] = useState(false);
  const [recentThoughtIds, setRecentThoughtIds] = useState<string[]>([]);
  const [toast, setToast] = useState<{
    msg: string;
    undoIds?: string[];
    restoreSnapshots?: Thought[];
    undoRecId?: string;
  } | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [prefsTab, setPrefsTab] = useState<"schedule" | "life">("schedule");
  const [driveOpen, setDriveOpen] = useState(false);
  const [dicePick, setDicePick] = useState<{ thoughtId: string; taskId?: string } | null>(
    null
  );
  const headerHpRef = useRef<HTMLSpanElement | null>(null);
  const [hpPulseKey, setHpPulseKey] = useState(0);
  const [flyingOrbs, setFlyingOrbs] = useState<
    { id: string; fromX: number; fromY: number; toX: number; toY: number; amount: number }[]
  >([]);

  const normalizeStatsForToday = (
    raw: GamificationStats,
    isDemoUser: boolean
  ): GamificationStats => {
    const todayStr = new Date().toISOString().slice(0, 10);
    if (raw.last_active_date === todayStr) return raw;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);
    const nextStreak =
      raw.last_active_date === yesterdayStr
        ? raw.streak_days + 1
        : isDemoUser
        ? Math.max(1, raw.streak_days)
        : 1;
    return {
      ...raw,
      last_active_date: todayStr,
      streak_days: nextStreak,
      today_captures: 0,
      today_focus_min: 0,
      today_shipped: 0,
    };
  };

  const userDb = useMemo(
    () => (session ? getUserDb(session.userId) : null),
    [session?.userId]
  );

  const showToast = (
    msg: string,
    undoIds?: string[],
    restoreSnapshots?: Thought[],
    undoRecId?: string
  ) => {
    setToast({ msg, undoIds, restoreSnapshots, undoRecId });
    const hasUndo = Boolean(
      (undoIds && undoIds.length > 0) ||
        (restoreSnapshots && restoreSnapshots.length > 0)
    );
    window.setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, hasUndo ? 6200 : 3200);
  };

  useEffect(() => {
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
      }
    });
    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session || !userDb) return;
    let mounted = true;
    async function bootstrap() {
      const health = await fetchHealth();
      if (mounted && health) {
        setServerOnline(true);
        setDemoMode(health.demo_mode);
      }

      const storedPrefs = await userDb!.preferences.get("default");
      if (storedPrefs) {
        if (mounted) setPrefs(storedPrefs);
      } else {
        const freshPrefs: UserPreferences = {
          ...DEFAULT_PREFERENCES,
          calibrated: session!.isDemo,
        };
        await userDb!.preferences.put(freshPrefs);
        if (mounted) setPrefs(freshPrefs);
      }

      const storedStats = await userDb!.gamification.get("default");
      if (storedStats) {
        const base = session!.isDemo ? DEFAULT_GAMIFICATION : createFreshGamification();
        const merged: GamificationStats = normalizeStatsForToday(
          {
            ...base,
            ...storedStats,
            hp: typeof storedStats.hp === "number" ? storedStats.hp : base.hp,
            cookies_completed:
              typeof storedStats.cookies_completed === "number"
                ? storedStats.cookies_completed
                : base.cookies_completed,
          },
          session!.isDemo
        );
        if (mounted) setStats(merged);
        await userDb!.gamification.put(merged);
      } else {
        const freshStats = session!.isDemo ? DEFAULT_GAMIFICATION : createFreshGamification();
        await userDb!.gamification.put(freshStats);
        if (mounted) setStats(freshStats);
      }

      const existingRecs = await userDb!.recordings
        .orderBy("created_at")
        .reverse()
        .toArray()
        .catch(() => [] as RawTranscript[]);
      if (mounted) setRecordings(existingRecs);

      if (session!.isCloud) {
        const cloud = await fetchCloudState(session!.userId).catch(() => null);
        if (cloud && mounted) {
          if (cloud.preferences) {
            setPrefs(cloud.preferences);
            await userDb!.preferences.put(cloud.preferences);
          }
          if (cloud.gamification) {
            const normalizedCloud = normalizeStatsForToday(
              cloud.gamification,
              session!.isDemo
            );
            setStats(normalizedCloud);
            await userDb!.gamification.put(normalizedCloud);
          }
          if (cloud.thoughts.length > 0) {
            await userDb!.thoughts.clear();
            await userDb!.thoughts.bulkPut(cloud.thoughts);
            setThoughts(cloud.thoughts);
            return;
          }
        }
      }

      const existing = await userDb!.thoughts.orderBy("created_at").reverse().toArray();
      if (session!.isDemo) {
        const hasV2Data = existing.length > 0 && existing.some((t) => Boolean(t.project_name));
        if (hasV2Data) {
          if (mounted) setThoughts(existing);
          return;
        }
        const remote = await fetchDemoSamples();
        const seed = remote?.samples || FALLBACK_DEMO_THOUGHTS;
        if (mounted && remote?.simulate_transcripts?.length) {
          setSimulateTranscripts(remote.simulate_transcripts);
        }
        await userDb!.thoughts.clear();
        await userDb!.thoughts.bulkPut(seed);
        const sorted = [...seed].sort((a, b) =>
          b.created_at.localeCompare(a.created_at)
        );
        if (mounted) setThoughts(sorted);
      } else {
        // Real user vault starts clean and strictly isolated
        if (mounted) setThoughts(existing);
      }
    }
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, [session, userDb]);

  const allRecordings = useMemo(() => {
    const byId = new Map<string, RawTranscript>();
    for (const r of recordings) {
      byId.set(r.id, r);
    }
    // Group any synced/legacy/demo thoughts that don't have a local RawTranscript row yet
    const synthetic = new Map<string, RawTranscript>();
    for (const t of thoughts) {
      const rid = t.recording_id || `legacy-${t.id}`;
      if (byId.has(rid)) continue;
      const existing = synthetic.get(rid);
      const text = t.recording_transcript || t.raw_transcript || t.summary || t.title;
      if (existing) {
        if (!existing.thought_ids.includes(t.id)) existing.thought_ids.push(t.id);
        if (t.created_at < existing.created_at) existing.created_at = t.created_at;
      } else {
        synthetic.set(rid, {
          id: rid,
          created_at: t.created_at,
          transcript: text,
          engine: t.provider || "on-device-router",
          thought_ids: [t.id],
        });
      }
    }
    return [...byId.values(), ...synthetic.values()].sort((a, b) =>
      b.created_at.localeCompare(a.created_at)
    );
  }, [recordings, thoughts]);

  const existingProjects = useMemo(() => {
    const names = new Set<string>();
    for (const t of thoughts) {
      if (t.project_name) names.add(t.project_name);
    }
    return Array.from(names).sort();
  }, [thoughts]);

  const bumpStats = async (
    patch: Partial<
      Pick<
        GamificationStats,
        "today_captures" | "today_focus_min" | "today_shipped" | "xp" | "hp" | "cookies_completed"
      >
    >
  ): Promise<GamificationStats> => {
    const base = normalizeStatsForToday(stats, Boolean(session?.isDemo));
    const next: GamificationStats = {
      ...base,
      today_captures: base.today_captures + (patch.today_captures || 0),
      today_focus_min: base.today_focus_min + (patch.today_focus_min || 0),
      today_shipped: base.today_shipped + (patch.today_shipped || 0),
      xp: base.xp + (patch.xp || 0),
      hp: base.hp + (patch.hp || 0),
      cookies_completed: base.cookies_completed + (patch.cookies_completed || 0),
    };
    setStats(next);
    if (userDb) await userDb.gamification.put(next);
    if (session?.isCloud) void upsertCloudStats(session.userId, next).catch(() => undefined);
    return next;
  };

  const formatToastProvider = (provider?: string): string => {
    if (provider === "edge-qwen2.5") return " · Qwen2.5";
    if (provider === "edge-smollm2") return " · Local AI";
    if (provider === "supabase-edge-groq") return " · Groq AI";
    if (provider === "supabase-edge-gemini") return " · Gemini Edge";
    if (provider === "supabase-edge-fallback") return " · Edge Smart";
    if (provider === "gemini-direct") return " · Gemini";
    if (provider === "on-device-fallback") return " · Fallback";
    return "";
  };

  const handleCapture = async (transcript: string): Promise<Thought[]> => {
    if (!userDb) return [];
    setIsRouting(true);
    const recordingId = `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    try {
      const existingThoughtRefs: ExistingThoughtRef[] = thoughts.slice(0, 25).map((t) => ({
        id: t.id,
        title: t.title,
        project_name: t.project_name || t.project_tag,
        domain: t.domain === "work" ? "work" : "personal",
        action_items: t.action_items || [],
      }));

      const routedList = await routeTranscriptMulti(transcript, {
        demoMode,
        user_profile: prefs.life_profile,
        existing_projects: existingProjects,
        existing_thoughts: existingThoughtRefs,
        recording_id: recordingId,
      });
      if (routedList.length === 0) return [];

      // Smart merge: update matching existing cards in place instead of creating duplicates
      const baselineById = new Map<string, Thought>();
      for (const t of thoughts) baselineById.set(t.id, t);

      const workingById = new Map<string, Thought>();
      const restoreMap = new Map<string, Thought>();
      const updatedMap = new Map<string, Thought>();
      const createdList: Thought[] = [];
      let totalAddedCookies = 0;

      for (const rawItem of routedList) {
        const stamped: Thought = {
          ...rawItem,
          recording_id: rawItem.recording_id || recordingId,
          recording_transcript: rawItem.recording_transcript || transcript,
        };
        const targetRef = findMergeTarget(stamped, Array.from(baselineById.values()));
        if (targetRef) {
          const currentTarget = workingById.get(targetRef.id) || targetRef;
          if (!restoreMap.has(targetRef.id)) {
            restoreMap.set(targetRef.id, targetRef);
          }
          const { merged, addedCookies } = mergeThoughtIntoExisting(currentTarget, stamped);
          workingById.set(targetRef.id, merged);
          updatedMap.set(targetRef.id, merged);
          totalAddedCookies += addedCookies;
        } else {
          createdList.push(stamped);
        }
      }

      const updatedList = Array.from(updatedMap.values());
      const restoreSnapshots = Array.from(restoreMap.values());
      const persistedList = [...updatedList, ...createdList];

      const rawRec: RawTranscript = {
        id: recordingId,
        created_at: new Date().toISOString(),
        transcript,
        engine: routedList[0].provider || "on-device-router",
        thought_ids: persistedList.map((t) => t.id),
      };

      await Promise.all([
        userDb.thoughts.bulkPut(persistedList),
        userDb.recordings.put(rawRec),
      ]);
      if (session?.isCloud) {
        await Promise.all(
          persistedList.map((item) =>
            upsertCloudThought(session.userId, item).catch(() => undefined)
          )
        );
      }

      setThoughts((prev) => {
        const next = prev.map((t) => updatedMap.get(t.id) || t);
        return createdList.length > 0 ? [...createdList, ...next] : next;
      });
      setRecordings((prev) => [rawRec, ...prev]);

      const arrivedIds = persistedList.map((t) => t.id);
      setRecentThoughtIds((prev) => Array.from(new Set([...prev, ...arrivedIds])));
      window.setTimeout(() => {
        setRecentThoughtIds((curr) => curr.filter((id) => !arrivedIds.includes(id)));
      }, 1500);

      const count = persistedList.length;
      await bumpStats({
        today_captures: 1,
        xp: Math.min(60, 15 * count),
        hp: Math.min(20, 5 * count),
      });

      const undoIds = createdList.map((t) => t.id);
      const providerTag = formatToastProvider(routedList[0].provider);
      const cookieSuffix =
        totalAddedCookies > 0
          ? ` (+${totalAddedCookies} cookie${totalAddedCookies === 1 ? "" : "s"})`
          : "";

      if (updatedList.length > 0 && createdList.length === 0) {
        if (updatedList.length === 1) {
          const single = updatedList[0];
          showToast(
            `Updated ${single.project_name || single.title}${cookieSuffix}${providerTag}`,
            undoIds,
            restoreSnapshots,
            recordingId
          );
        } else {
          showToast(
            `Updated ${updatedList.length} cards${cookieSuffix}${providerTag}`,
            undoIds,
            restoreSnapshots,
            recordingId
          );
        }
      } else if (updatedList.length > 0 && createdList.length > 0) {
        showToast(
          `Updated ${updatedList.length} · Created ${createdList.length} idea${
            createdList.length === 1 ? "" : "s"
          }${providerTag}`,
          undoIds,
          restoreSnapshots,
          recordingId
        );
      } else if (createdList.length > 1) {
        const uniqueProjects = new Set(
          createdList.map((t) => t.project_name || t.project_tag)
        ).size;
        showToast(
          `Split into ${createdList.length} ideas across ${uniqueProjects} project${
            uniqueProjects === 1 ? "" : "s"
          }${providerTag}`,
          undoIds,
          restoreSnapshots,
          recordingId
        );
      } else {
        const single = createdList[0];
        const domainLabel = single.domain === "work" ? "Work" : "Personal";
        showToast(
          `Created ${domainLabel} · ${single.project_name || single.project_tag}${providerTag}`,
          undoIds,
          restoreSnapshots,
          recordingId
        );
      }
      return persistedList;
    } catch {
      const localFallback: Thought = {
        id: `local-${Date.now()}`,
        created_at: new Date().toISOString(),
        intent: /remind|tomorrow|friday|due/i.test(transcript) ? "reminder" : "idea",
        domain: /work|meeting|outlook|team|roadmap/i.test(transcript) ? "work" : "personal",
        project_name: "General Inbox",
        title: transcript.split(/\s+/).slice(0, 7).join(" "),
        project_tag: "offline-capture",
        summary: transcript,
        action_items: [],
        micro_tasks: [
          {
            id: `mt-local-${Date.now()}`,
            title: transcript.slice(0, 64),
            duration_min: 15,
            energy: "low",
            hp_tier: "low",
            xp: 25,
            done: false,
          },
        ],
        related_tags: ["offline"],
        due_date: null,
        mermaid_or_chart_data: null,
        confidence: 0.78,
        raw_transcript: transcript,
        recording_id: recordingId,
        recording_transcript: transcript,
        provider: "offline-local",
      };
      const rawRec: RawTranscript = {
        id: recordingId,
        created_at: localFallback.created_at,
        transcript,
        engine: "offline-local",
        thought_ids: [localFallback.id],
      };
      await Promise.all([
        userDb.thoughts.put(localFallback),
        userDb.recordings.put(rawRec),
      ]);
      setThoughts((prev) => [localFallback, ...prev]);
      setRecordings((prev) => [rawRec, ...prev]);
      await bumpStats({ today_captures: 1, xp: 10, hp: 5 });
      showToast("Saved offline", [localFallback.id]);
      return [localFallback];
    } finally {
      setIsRouting(false);
    }
  };

  const handleRestructure = async (rec: RawTranscript) => {
    if (!userDb) return;
    setIsRouting(true);
    try {
      const oldIds = thoughts
        .filter((t) => t.recording_id === rec.id || rec.thought_ids.includes(t.id))
        .map((t) => t.id);

      const remainingProjects = Array.from(
        new Set(
          thoughts
            .filter((t) => !oldIds.includes(t.id) && t.project_name)
            .map((t) => t.project_name!)
        )
      );

      const nextList = await routeTranscriptMulti(rec.transcript, {
        demoMode,
        user_profile: prefs.life_profile,
        existing_projects: remainingProjects,
        recording_id: rec.id,
      });
      if (nextList.length === 0) return;

      const stamped = nextList.map((t) => ({
        ...t,
        recording_id: rec.id,
        recording_transcript: rec.transcript,
      }));
      const updatedRec: RawTranscript = {
        ...rec,
        engine: stamped[0].provider || "on-device-router",
        thought_ids: stamped.map((t) => t.id),
      };

      if (oldIds.length > 0) {
        await userDb.thoughts.bulkDelete(oldIds);
        if (session?.isCloud) {
          await Promise.all(
            oldIds.map((id) => deleteCloudThought(session.userId, id).catch(() => undefined))
          );
        }
      }
      await Promise.all([
        userDb.thoughts.bulkPut(stamped),
        userDb.recordings.put(updatedRec),
      ]);
      if (session?.isCloud) {
        await Promise.all(
          stamped.map((t) => upsertCloudThought(session.userId, t).catch(() => undefined))
        );
      }

      const oldSet = new Set(oldIds);
      setThoughts((prev) => [...stamped, ...prev.filter((t) => !oldSet.has(t.id))]);
      setRecordings((prev) => {
        const exists = prev.some((r) => r.id === rec.id);
        return exists
          ? prev.map((r) => (r.id === rec.id ? updatedRec : r))
          : [updatedRec, ...prev];
      });
      showToast(
        `Re-structured into ${stamped.length} idea${stamped.length === 1 ? "" : "s"}${formatToastProvider(
          stamped[0].provider
        )}`
      );
    } finally {
      setIsRouting(false);
    }
  };

  const handleOnboardingComplete = async (
    nextPrefs: UserPreferences,
    bonusHp: number
  ) => {
    if (!session || !userDb) return;
    setPrefs(nextPrefs);
    await userDb.preferences.put(nextPrefs);
    if (session.isCloud) {
      void upsertCloudPreferences(session.userId, nextPrefs, true).catch(() => undefined);
    }
    await bumpStats({ hp: bonusHp, xp: 50 });
    const updatedSession = markUserOnboarded(session.userId);
    if (updatedSession) setSession(updatedSession);
    setActiveTab("inbox");
    showToast(`Welcome aboard · +${bonusHp} HP`);
  };

  const handleLogout = () => {
    logoutSession();
    setSession(null);
    setThoughts([]);
    setActiveTab("inbox");
  };

  const handleUndo = async (
    ids: string[] = [],
    restoreSnapshots: Thought[] = [],
    undoRecId?: string
  ) => {
    if (!userDb || (ids.length === 0 && restoreSnapshots.length === 0)) return;
    const idSet = new Set(ids);
    const affectedRecIds = new Set<string>(
      thoughts
        .filter((t) => idSet.has(t.id) && t.recording_id)
        .map((t) => t.recording_id!)
    );
    if (undoRecId) affectedRecIds.add(undoRecId);

    if (ids.length > 0) {
      await userDb.thoughts.bulkDelete(ids);
      if (session?.isCloud) {
        await Promise.all(
          ids.map((id) => deleteCloudThought(session.userId, id).catch(() => undefined))
        );
      }
    }
    if (restoreSnapshots.length > 0) {
      await userDb.thoughts.bulkPut(restoreSnapshots);
      if (session?.isCloud) {
        await Promise.all(
          restoreSnapshots.map((snap) =>
            upsertCloudThought(session.userId, snap).catch(() => undefined)
          )
        );
      }
    }
    if (affectedRecIds.size > 0) {
      const recIds = Array.from(affectedRecIds);
      await userDb.recordings.bulkDelete(recIds);
      setRecordings((prev) => prev.filter((r) => !affectedRecIds.has(r.id)));
    }

    const restoreById = new Map<string, Thought>();
    for (const snap of restoreSnapshots) restoreById.set(snap.id, snap);
    setThoughts((prev) =>
      prev
        .filter((t) => !idSet.has(t.id))
        .map((t) => restoreById.get(t.id) || t)
    );
    const totalAffected = ids.length + restoreSnapshots.length;
    setToast({ msg: totalAffected > 1 ? `Undid ${totalAffected} updates` : "Undone" });
    window.setTimeout(() => setToast(null), 1800);
  };

  const handleUpdate = async (updated: Thought) => {
    if (!userDb) return;
    await userDb.thoughts.put(updated);
    if (session?.isCloud) void upsertCloudThought(session.userId, updated).catch(() => undefined);
    setThoughts((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    showToast("Saved");
  };

  const handleDelete = async (id: string) => {
    if (!userDb) return;
    await userDb.thoughts.delete(id);
    if (session?.isCloud) void deleteCloudThought(session.userId, id).catch(() => undefined);
    setThoughts((prev) => prev.filter((t) => t.id !== id));
    showToast("Removed");
  };

  const handleToggleMicroTask = async (thoughtId: string, taskId: string) => {
    if (!userDb) return;
    const target = thoughts.find((t) => t.id === thoughtId);
    if (!target || !target.micro_tasks) return;
    let newlyDone = false;
    let duration: 15 | 30 = 15;
    let xpGain = 25;
    let hpGain = 10;

    const nextTasks = target.micro_tasks.map((mt) => {
      if (mt.id !== taskId) return mt;
      if (!mt.done) {
        newlyDone = true;
        duration = mt.duration_min;
        const meta = getCookieMeta(mt);
        xpGain = meta.xp;
        hpGain = meta.hpBonus;
      }
      return { ...mt, done: !mt.done };
    });

    const updated = { ...target, micro_tasks: nextTasks };
    await userDb.thoughts.put(updated);
    if (session?.isCloud) void upsertCloudThought(session.userId, updated).catch(() => undefined);
    setThoughts((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    if (newlyDone) {
      const next = await bumpStats({
        today_focus_min: duration,
        today_shipped: 1,
        xp: xpGain,
        hp: hpGain,
        cookies_completed: 1,
      });
      if (next.cookies_completed === UNLOCK_30M_THRESHOLD) {
        showToast("Unlocked 30m High-HP Cookies (+90 XP)");
      } else {
        showToast(`Cookie earned · +${xpGain} XP · +${hpGain} HP`);
      }
    }
  };

  const handleCompleteCookieFromTimer = async (
    thoughtId: string,
    taskId: string,
    durationMin: 15 | 30,
    xp: number,
    hpBonus: number
  ) => {
    if (!userDb) return;
    const target = thoughts.find((t) => t.id === thoughtId);
    if (target?.micro_tasks) {
      const updated = {
        ...target,
        micro_tasks: target.micro_tasks.map((mt) =>
          mt.id === taskId ? { ...mt, done: true } : mt
        ),
      };
      await userDb.thoughts.put(updated);
      if (session?.isCloud) void upsertCloudThought(session.userId, updated).catch(() => undefined);
      setThoughts((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    }
    const next = await bumpStats({
      today_focus_min: durationMin,
      today_shipped: 1,
      xp,
      hp: hpBonus,
      cookies_completed: 1,
    });
    if (next.cookies_completed === UNLOCK_30M_THRESHOLD) {
      showToast("Unlocked 30m High-HP Cookies (+90 XP)");
    }
  };

  const handleLifeQuestionComplete = async (
    card: LifeQuestionCard,
    answer: string,
    originRect: DOMRect | null
  ) => {
    if (!userDb) return;
    const prevRefinements = prefs.life_profile.refinements || {};
    const nextRefinements = {
      ...prevRefinements,
      [card.id]: {
        id: card.id,
        kicker: card.kicker,
        question: card.question,
        answer,
        source_project: card.sourceProject,
        answered_at: new Date().toISOString(),
      },
    };
    const nextProfile: LifeProfile = {
      ...prefs.life_profile,
      ...(card.profileField ? { [card.profileField]: answer } : {}),
      refinements: nextRefinements,
    };
    const nextPrefs: UserPreferences = {
      ...prefs,
      life_profile: nextProfile,
    };
    setPrefs(nextPrefs);
    await userDb.preferences.put(nextPrefs);
    if (session?.isCloud) {
      void upsertCloudPreferences(
        session.userId,
        nextPrefs,
        Boolean(session.onboarded)
      ).catch(() => undefined);
    }

    const amount = LIFE_QUESTION_HP_REWARD;
    const fromX = originRect
      ? originRect.left + originRect.width / 2
      : window.innerWidth / 2;
    const fromY = originRect
      ? originRect.top + originRect.height / 2
      : window.innerHeight / 2;
    const targetRect = headerHpRef.current?.getBoundingClientRect();
    const toX = targetRect ? targetRect.left + targetRect.width / 2 : 96;
    const toY = targetRect ? targetRect.top + targetRect.height / 2 : 28;
    const orbId = `orb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    setFlyingOrbs((prev) => [...prev, { id: orbId, fromX, fromY, toX, toY, amount }]);
    window.setTimeout(() => {
      setFlyingOrbs((prev) => prev.filter((o) => o.id !== orbId));
      setHpPulseKey((k) => k + 1);
      void bumpStats({ hp: amount, xp: 10 });
    }, 620);
  };

  const handleLifeDeckFinish = async () => {
    if (!userDb) return;
    if (!prefs.calibrated) {
      const nextPrefs: UserPreferences = { ...prefs, calibrated: true };
      setPrefs(nextPrefs);
      await userDb.preferences.put(nextPrefs);
      if (session?.isCloud) {
        void upsertCloudPreferences(session.userId, nextPrefs, true).catch(() => undefined);
      }
    }
    showToast("Life map tuned · +5 HP per question");
  };

  const handleSavePrefs = async (next: UserPreferences) => {
    if (!userDb) return;
    setPrefs(next);
    await userDb.preferences.put(next);
    if (session?.isCloud) {
      void upsertCloudPreferences(session.userId, next, Boolean(session.onboarded)).catch(() => undefined);
    }
    showToast(next.calibrated ? "Life profile saved" : "Preferences saved");
  };

  const handleDownloadIcs = (thought: Thought, title?: string, durationMin?: number) => {
    const msg = downloadCalendarInvite(thought, prefs, { title, durationMin });
    showToast(msg);
  };

  const handleStartSprint = (thought: Thought, taskId?: string) => {
    setDicePick({ thoughtId: thought.id, taskId });
    setActiveTab("dice");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleExportMarkdown = async (thought: Thought) => {
    const msg = await exportThoughtMarkdown(thought);
    showToast(msg);
  };

  const handlePushGoogle = async (thought: Thought) => {
    if (!userDb) return;
    try {
      const res = await pushToGoogleWorkspace(thought, demoMode);
      const updated = {
        ...thought,
        synced_google: res.status === "synced" || res.status === "simulated",
      };
      await userDb.thoughts.put(updated);
      setThoughts((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      showToast(res.message || `Synced to ${res.target}`);
    } catch {
      showToast("Sync unavailable");
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return thoughts.filter((t) => {
      if (intentFilter !== "all" && t.intent !== intentFilter) return false;
      if (
        projectFilter !== "all" &&
        (t.project_name || t.project_tag) !== projectFilter
      ) {
        return false;
      }
      if (
        q &&
        !`${t.title} ${t.summary} ${t.project_name || ""} ${t.project_tag} ${
          t.raw_transcript || ""
        }`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [thoughts, intentFilter, projectFilter, search]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: thoughts.length };
    for (const t of thoughts) {
      map[t.intent] = (map[t.intent] || 0) + 1;
    }
    return map;
  }, [thoughts]);

  const pendingLifeQuestions = useMemo(
    () => buildLifeQuestionQueue(thoughts, prefs),
    [thoughts, prefs]
  );

  const todayStr = new Date().toISOString().slice(0, 10);
  const realTodayCaptures = useMemo(
    () => allRecordings.filter((r) => r.created_at.slice(0, 10) === todayStr).length,
    [allRecordings, todayStr]
  );
  const displayStats = useMemo(
    () => ({
      ...stats,
      today_captures: session?.isDemo ? stats.today_captures : realTodayCaptures,
    }),
    [stats, session?.isDemo, realTodayCaptures]
  );

  // 0. Password recovery link clicked from email -> Set new password
  if (recoveryMode) {
    return (
      <AuthPortal
        initialMode="reset"
        onRecoveryDone={() => setRecoveryMode(false)}
        onAuthenticated={(s) => {
          setRecoveryMode(false);
          setSession(s);
        }}
      />
    );
  }

  // 1. Unauthenticated -> Show Apple-style Auth Portal
  if (!session) {
    return <AuthPortal onAuthenticated={(s) => setSession(s)} />;
  }

  // 2. Brand-new user -> From-scratch Brain Dump + Life Questions onboarding
  if (!session.onboarded) {
    return (
      <OnboardingFlow
        displayName={session.displayName}
        initialPrefs={prefs}
        onCaptureInitialThought={handleCapture}
        onComplete={handleOnboardingComplete}
      />
    );
  }

  const capturePct = Math.min(
    1,
    displayStats.today_captures / Math.max(1, prefs.daily_capture_goal)
  );
  const focusPct = Math.min(
    1,
    displayStats.today_focus_min / Math.max(1, prefs.daily_focus_goal_min)
  );

  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      <header className="sticky top-0 z-30 border-b border-black/[0.05] bg-canvas/85 backdrop-blur-2xl">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab("life")}
            className="inline-flex items-center gap-2.5 rounded-full py-1 pr-2 hover:bg-subtle transition"
            title="Structure Your Life & HP"
          >
            <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden="true">
              <circle cx="16" cy="16" r="12" fill="none" stroke="rgba(255,149,0,0.18)" strokeWidth="3.2" />
              <circle
                cx="16"
                cy="16"
                r="12"
                fill="none"
                stroke="#FF9500"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 12}
                strokeDashoffset={2 * Math.PI * 12 * (1 - Math.max(0.08, capturePct))}
                transform="rotate(-90 16 16)"
              />
              <circle cx="16" cy="16" r="7.4" fill="none" stroke="rgba(52,199,89,0.2)" strokeWidth="3" />
              <circle
                cx="16"
                cy="16"
                r="7.4"
                fill="none"
                stroke="#34C759"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 7.4}
                strokeDashoffset={2 * Math.PI * 7.4 * (1 - Math.max(0.08, focusPct))}
                transform="rotate(-90 16 16)"
              />
            </svg>
            <div className="text-left leading-tight">
              <div className="flex items-center gap-1.5 text-[15px] font-semibold tracking-[-0.02em] text-ink-primary">
                <span>{session.isDemo ? "ThoughtOS" : session.displayName}</span>
                {import.meta.env.VITE_APP_ENV === "dev" && (
                  <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-700">
                    DEV
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 text-[10px] font-medium text-ink-tertiary">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    serverOnline ? "bg-apple-green" : "bg-ink-tertiary"
                  }`}
                />
                <motion.span
                  ref={headerHpRef}
                  data-testid="header-hp-badge"
                  key={`header-hp-${hpPulseKey}`}
                  initial={false}
                  animate={
                    hpPulseKey > 0
                      ? { scale: [1, 1.28, 1], color: ["#6E6E73", "#D70015", "#6E6E73"] }
                      : undefined
                  }
                  transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                  className="inline-block origin-left tabular-nums"
                >
                  {stats.hp} HP
                </motion.span>
                <span>· {stats.xp} XP</span>
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDriveOpen(true)}
              title="Drive Mode (Hands-Free)"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-subtle px-3 text-xs font-medium text-ink-primary hover:bg-black/[0.07] transition"
            >
              <Car className="h-4 w-4" />
              <span className="hidden sm:inline">Drive</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPrefsTab("schedule");
                setPrefsOpen(true);
              }}
              title="Schedule & Calendar Preferences"
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary hover:bg-subtle hover:text-ink-primary transition"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => showToast(exportAllThoughtsBundle(thoughts))}
              title="Export Markdown Vault"
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary hover:bg-subtle hover:text-ink-primary transition"
            >
              <Download className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title={`Sign out (${session.username})`}
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary hover:bg-apple-red/10 hover:text-apple-red transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-28 sm:px-6">
        {activeTab === "inbox" && (
          <>
            <VoiceCapture
              onCapture={async (text) => {
                await handleCapture(text);
              }}
              simulateTranscripts={simulateTranscripts}
              isRouting={isRouting}
              demoMode={demoMode}
              existingProjects={existingProjects}
              userProfile={prefs.life_profile}
            />

            <FocusRings
              stats={displayStats}
              prefs={prefs}
              onOpenCalibrate={() => setActiveTab("life")}
              onOpenDice={() => setActiveTab("dice")}
            />

            {/* Ideas | Raw Transcripts Segmented Switch */}
            <div className="mt-8 mb-4 flex items-center justify-between gap-3">
              <div className="inline-flex rounded-full bg-subtle p-1">
                {(
                  [
                    { id: "ideas", label: "Ideas", count: thoughts.length },
                    { id: "raw", label: "Raw", count: allRecordings.length },
                  ] as const
                ).map((v) => {
                  const active = captureView === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      data-testid={`view-${v.id}`}
                      onClick={() => setCaptureView(v.id)}
                      className={`relative inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                        active ? "text-ink-primary" : "text-ink-secondary hover:text-ink-primary"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="captureViewPill"
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)]"
                        />
                      )}
                      <span className="relative z-10">{v.label}</span>
                      <span className="relative z-10 tabular-nums text-[10px] text-ink-tertiary">
                        {v.count}
                      </span>
                    </button>
                  );
                })}
              </div>
              <span className="hidden text-[11px] text-ink-tertiary sm:inline">
                {captureView === "raw"
                  ? "Original transcripts · tap Re-structure to re-run AI"
                  : "Auto-split & structured ideas"}
              </span>
            </div>

            {captureView === "raw" ? (
              <RawTranscriptsView
                recordings={allRecordings}
                thoughts={thoughts}
                isRouting={isRouting}
                onRestructure={handleRestructure}
                onSaveFile={(rec, children) =>
                  showToast(exportRawTranscriptMarkdown(rec, children))
                }
                onSelectThought={(item) => {
                  setCaptureView("ideas");
                  setIntentFilter("all");
                  setProjectFilter(item.project_name || "all");
                  setSearch("");
                }}
              />
            ) : (
              <>
                <div className="mb-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-0.5 overflow-x-auto rounded-full bg-subtle p-1 no-scrollbar">
                    {INTENT_FILTERS.map((f) => {
                      const active = intentFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setIntentFilter(f.id)}
                          data-testid={`filter-${f.id}`}
                          className={`relative shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                            active ? "text-ink-primary" : "text-ink-secondary hover:text-ink-primary"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="segmentedPill"
                              transition={{ type: "spring", stiffness: 420, damping: 34 }}
                              className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)]"
                            />
                          )}
                          <span className="relative z-10 flex items-center gap-1">
                            <span>{f.label}</span>
                            <span className="tabular-nums text-[10px] text-ink-tertiary">
                              {counts[f.id] || 0}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <select
                        value={projectFilter}
                        onChange={(e) => setProjectFilter(e.target.value)}
                        aria-label="Filter by project"
                        className="appearance-none rounded-full bg-subtle py-1.5 pl-3 pr-7 text-xs font-medium text-ink-secondary focus:outline-none focus:ring-2 focus:ring-apple-blue/20 cursor-pointer"
                      >
                        <option value="all">All projects</option>
                        {existingProjects.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2 top-2 h-3.5 w-3.5 text-ink-tertiary" />
                    </div>

                    <div className="relative flex-1 sm:w-44">
                      <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-tertiary" />
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search"
                        className="w-full rounded-full bg-subtle py-1.5 pl-8 pr-3 text-xs text-ink-primary placeholder:text-ink-tertiary focus:outline-none focus:ring-2 focus:ring-apple-blue/20"
                      />
                    </div>
                  </div>
                </div>

                {filtered.length === 0 ? (
                  <motion.div
                    key="empty-state"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="rounded-[24px] border border-black/[0.06] bg-white p-12 text-center"
                  >
                    <p className="text-sm font-medium text-ink-primary">
                      {thoughts.length === 0 ? "Your private vault is ready" : "No matching thoughts"}
                    </p>
                    <p className="mt-1 text-xs text-ink-secondary">
                      Tap the mic orb above to capture your first thought.
                    </p>
                  </motion.div>
                ) : (
                  <motion.div
                    key="thought-grid"
                    layout
                    initial={false}
                    animate={{ opacity: 1 }}
                    className="grid grid-cols-1 gap-4 lg:grid-cols-2"
                  >
                    <AnimatePresence mode="popLayout">
                      {filtered.map((thought, idx) => (
                        <ThoughtCard
                          key={thought.id}
                          thought={thought}
                          index={idx}
                          cookiesCompleted={stats.cookies_completed}
                          isJustArrived={recentThoughtIds.includes(thought.id)}
                          onUpdate={(u) => void handleUpdate(u)}
                          onDelete={(id) => void handleDelete(id)}
                          onExportMarkdown={(t) => void handleExportMarkdown(t)}
                          onPushGoogle={(t) => void handlePushGoogle(t)}
                          onDownloadIcs={(t) => handleDownloadIcs(t)}
                          onToggleMicroTask={(tid, mid) => void handleToggleMicroTask(tid, mid)}
                          onStartSprint={handleStartSprint}
                        />
                      ))}
                    </AnimatePresence>
                  </motion.div>
                )}
              </>
            )}
          </>
        )}

        {activeTab === "dice" && (
          <DicePomodoro
            thoughts={thoughts}
            prefs={prefs}
            stats={stats}
            initialPick={dicePick}
            onCompleteCookie={(tid, mid, dur, xp, hpBonus) =>
              void handleCompleteCookieFromTimer(tid, mid, dur, xp, hpBonus)
            }
            onDownloadIcs={handleDownloadIcs}
          />
        )}

        {activeTab === "life" && (
          <StructureLifeDeck
            thoughts={thoughts}
            prefs={prefs}
            hp={stats.hp}
            hpPulseKey={hpPulseKey}
            onCompleteQuestion={(card, answer, originRect) =>
              void handleLifeQuestionComplete(card, answer, originRect)
            }
            onFinishCoreDeck={() => void handleLifeDeckFinish()}
          />
        )}

        {activeTab === "graph" && (
          <ThoughtGraph
            thoughts={thoughts}
            onDownloadIcs={(t) => handleDownloadIcs(t)}
            onStartSprint={handleStartSprint}
          />
        )}
      </main>

      <div className="pointer-events-none fixed inset-x-0 bottom-[84px] z-50 flex justify-center px-4">
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.94 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              role="status"
              className="pointer-events-auto flex items-center gap-2 rounded-full bg-ink-primary px-4 py-2 text-xs font-medium text-white shadow-apple-lg"
            >
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-apple-green text-ink-primary">
                <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
              </span>
              <span className="max-w-[230px] truncate sm:max-w-none">{toast.msg}</span>
              {((toast.undoIds && toast.undoIds.length > 0) ||
                (toast.restoreSnapshots && toast.restoreSnapshots.length > 0)) && (
                <button
                  type="button"
                  data-testid="toast-undo-btn"
                  onClick={() =>
                    void handleUndo(
                      toast.undoIds || [],
                      toast.restoreSnapshots || [],
                      toast.undoRecId
                    )
                  }
                  className="ml-0.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-white/25 transition"
                >
                  {(toast.undoIds?.length || 0) + (toast.restoreSnapshots?.length || 0) > 1
                    ? "Undo all"
                    : "Undo"}
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-3">
        <nav
          aria-label="Primary app navigation"
          className="pointer-events-auto inline-flex items-center gap-0.5 rounded-full border border-black/[0.08] bg-white/85 p-1.5 shadow-[0_12px_36px_-6px_rgba(0,0,0,0.14)] backdrop-blur-2xl"
        >
          {DOCK_TABS.map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                data-testid={`nav-${tab.id}`}
                className={`relative flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold transition-colors sm:px-5 ${
                  active ? "text-apple-blue" : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="iosTabIndicator"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-apple-blue/[0.1]"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" strokeWidth={active ? 2.4 : 2} />
                <span className="relative z-10">{tab.label}</span>
                {tab.id === "life" && pendingLifeQuestions.length > 0 && (
                  <span
                    data-testid="nav-life-badge"
                    className="relative z-10 ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-apple-blue px-1 text-[9px] font-bold leading-none text-white tabular-nums"
                  >
                    {pendingLifeQuestions.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <PreferencesModal
        open={prefsOpen}
        initialTab={prefsTab}
        prefs={prefs}
        onSave={(next) => void handleSavePrefs(next)}
        onClose={() => setPrefsOpen(false)}
      />

      <DriveMode
        open={driveOpen}
        simulateTranscripts={simulateTranscripts}
        onCapture={handleCapture}
        onClose={() => setDriveOpen(false)}
        existingProjects={existingProjects}
        userProfile={prefs.life_profile}
      />

      {/* Flying +5 HP Orb Overlay */}
      <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
        <AnimatePresence>
          {flyingOrbs.map((orb) => {
            const midX = (orb.fromX + orb.toX) / 2 - 48;
            const midY = Math.max(48, (orb.fromY + orb.toY) / 2 - 20);
            return (
              <motion.div
                key={orb.id}
                data-testid="flying-hp-orb"
                initial={{ x: orb.fromX, y: orb.fromY, scale: 0.9, opacity: 1 }}
                animate={{
                  x: [orb.fromX, midX, orb.toX],
                  y: [orb.fromY, midY, orb.toY],
                  scale: [0.95, 1.18, 0.72],
                  opacity: [1, 1, 1, 0],
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
                className="absolute -left-7 -top-3.5 inline-flex items-center gap-1 rounded-full bg-[#D70015] px-2.5 py-1 text-[11px] font-bold text-white shadow-[0_8px_20px_rgba(215,0,21,0.45)]"
              >
                +{orb.amount} HP
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
