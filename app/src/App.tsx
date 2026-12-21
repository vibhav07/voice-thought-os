import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Check,
  ChevronDown,
  Car,
  SlidersHorizontal,
  RotateCcw,
} from "lucide-react";
import {
  db,
  DEFAULT_GAMIFICATION,
  DEFAULT_PREFERENCES,
  FALLBACK_DEMO_THOUGHTS,
  FALLBACK_SIMULATE_TRANSCRIPTS,
} from "./db";
import type {
  AppTab,
  GamificationStats,
  IntentType,
  Thought,
  UserPreferences,
} from "./types";
import {
  fetchDemoSamples,
  fetchHealth,
  pushToGoogleWorkspace,
  routeTranscript,
} from "./lib/api";
import { exportAllThoughtsBundle, exportThoughtMarkdown } from "./lib/markdown";
import { downloadCalendarInvite } from "./lib/ics";
import { VoiceCapture } from "./components/VoiceCapture";
import { FocusRings } from "./components/FocusRings";
import { ThoughtCard } from "./components/ThoughtCard";
import { ThoughtGraph } from "./components/ThoughtGraph";
import { DicePomodoro } from "./components/DicePomodoro";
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

const NAV_TABS: { id: AppTab; label: string }[] = [
  { id: "inbox", label: "Inbox" },
  { id: "graph", label: "Graph" },
  { id: "dice", label: "Roll Dice" },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("inbox");
  const [thoughts, setThoughts] = useState<Thought[]>([]);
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
  const [toast, setToast] = useState<{ msg: string; undoId?: string } | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [prefsTab, setPrefsTab] = useState<"schedule" | "life">("schedule");
  const [driveOpen, setDriveOpen] = useState(false);
  const [dicePick, setDicePick] = useState<{ thoughtId: string; taskId?: string } | null>(
    null
  );

  const showToast = (msg: string, undoId?: string) => {
    setToast({ msg, undoId });
    window.setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, undoId ? 5200 : 3200);
  };

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      const health = await fetchHealth();
      if (mounted && health) {
        setServerOnline(true);
        setDemoMode(health.demo_mode);
      }

      const storedPrefs = await db.preferences.get("default");
      if (storedPrefs) {
        if (mounted) setPrefs(storedPrefs);
      } else {
        await db.preferences.put(DEFAULT_PREFERENCES);
      }

      const storedStats = await db.gamification.get("default");
      if (storedStats) {
        if (mounted) setStats(storedStats);
      } else {
        await db.gamification.put(DEFAULT_GAMIFICATION);
      }

      const existing = await db.thoughts.orderBy("created_at").reverse().toArray();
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
      await db.thoughts.clear();
      await db.thoughts.bulkPut(seed);
      const sorted = [...seed].sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      );
      if (mounted) setThoughts(sorted);
    }
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  const existingProjects = useMemo(() => {
    const names = new Set<string>();
    for (const t of thoughts) {
      if (t.project_name) names.add(t.project_name);
    }
    return Array.from(names).sort();
  }, [thoughts]);

  const bumpStats = async (patch: Partial<Pick<GamificationStats, "today_captures" | "today_focus_min" | "today_shipped" | "xp">>) => {
    const next: GamificationStats = {
      ...stats,
      today_captures: stats.today_captures + (patch.today_captures || 0),
      today_focus_min: stats.today_focus_min + (patch.today_focus_min || 0),
      today_shipped: stats.today_shipped + (patch.today_shipped || 0),
      xp: stats.xp + (patch.xp || 0),
    };
    setStats(next);
    await db.gamification.put(next);
  };

  const handleCapture = async (transcript: string): Promise<Thought | null> => {
    setIsRouting(true);
    try {
      const routed = await routeTranscript(transcript, {
        demoMode,
        user_profile: prefs.life_profile,
        existing_projects: existingProjects,
      });
      const mergedInto = existingProjects.includes(routed.project_name || "");
      await db.thoughts.put(routed);
      setThoughts((prev) => [routed, ...prev]);
      await bumpStats({ today_captures: 1, xp: 15 });
      const domainLabel = routed.domain === "work" ? "Work" : "Personal";
      showToast(
        `${mergedInto ? "Merged into" : "Created"} ${domainLabel} · ${
          routed.project_name || routed.project_tag
        } (+15 XP)`,
        routed.id
      );
      return routed;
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
            energy: "medium",
            done: false,
          },
        ],
        related_tags: ["offline"],
        due_date: null,
        mermaid_or_chart_data: null,
        confidence: 0.78,
        raw_transcript: transcript,
        provider: "offline-local",
      };
      await db.thoughts.put(localFallback);
      setThoughts((prev) => [localFallback, ...prev]);
      await bumpStats({ today_captures: 1, xp: 10 });
      showToast("Saved offline to local vault", localFallback.id);
      return localFallback;
    } finally {
      setIsRouting(false);
    }
  };

  const handleUndo = async (id: string) => {
    await db.thoughts.delete(id);
    setThoughts((prev) => prev.filter((t) => t.id !== id));
    setToast({ msg: "Capture undone" });
    window.setTimeout(() => setToast(null), 2000);
  };

  const handleUpdate = async (updated: Thought) => {
    await db.thoughts.put(updated);
    setThoughts((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    showToast("Changes saved");
  };

  const handleDelete = async (id: string) => {
    await db.thoughts.delete(id);
    setThoughts((prev) => prev.filter((t) => t.id !== id));
    showToast("Thought removed");
  };

  const handleToggleMicroTask = async (thoughtId: string, taskId: string) => {
    const target = thoughts.find((t) => t.id === thoughtId);
    if (!target || !target.micro_tasks) return;
    let newlyDone = false;
    let duration: 15 | 30 = 15;
    const nextTasks = target.micro_tasks.map((mt) => {
      if (mt.id !== taskId) return mt;
      if (!mt.done) {
        newlyDone = true;
        duration = mt.duration_min;
      }
      return { ...mt, done: !mt.done };
    });
    const updated = { ...target, micro_tasks: nextTasks };
    await db.thoughts.put(updated);
    setThoughts((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    if (newlyDone) {
      await bumpStats({ today_focus_min: duration, today_shipped: 1, xp: 35 });
      showToast(`Sprint done · +${duration}m Focus · +35 XP`);
    }
  };

  const handleCompleteSprintFromTimer = async (
    thoughtId: string,
    taskId: string,
    durationMin: 15 | 30
  ) => {
    const target = thoughts.find((t) => t.id === thoughtId);
    if (target?.micro_tasks) {
      const updated = {
        ...target,
        micro_tasks: target.micro_tasks.map((mt) =>
          mt.id === taskId ? { ...mt, done: true } : mt
        ),
      };
      await db.thoughts.put(updated);
      setThoughts((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    }
    await bumpStats({ today_focus_min: durationMin, today_shipped: 1, xp: 50 });
  };

  const handleSavePrefs = async (next: UserPreferences) => {
    setPrefs(next);
    await db.preferences.put(next);
    showToast(next.calibrated ? "Life profile calibrated" : "Preferences saved");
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
    try {
      const res = await pushToGoogleWorkspace(thought, demoMode);
      const updated = {
        ...thought,
        synced_google: res.status === "synced" || res.status === "simulated",
      };
      await db.thoughts.put(updated);
      setThoughts((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      showToast(res.message || `Synced to ${res.target}`);
    } catch {
      showToast("Google sync unavailable right now");
    }
  };

  const handleResetDemo = async () => {
    await db.thoughts.clear();
    await db.thoughts.bulkPut(FALLBACK_DEMO_THOUGHTS);
    setThoughts(
      [...FALLBACK_DEMO_THOUGHTS].sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      )
    );
    showToast("Demo vault restored");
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

  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      {/* Frosted Apple Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/80 backdrop-blur-2xl">
        <div className="mx-auto flex h-[54px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
              <rect x="2" y="8" width="3.2" height="8" rx="1.6" fill="#1D1D1F" />
              <rect x="7.4" y="3.5" width="3.2" height="17" rx="1.6" fill="#1D1D1F" />
              <rect x="12.8" y="6" width="3.2" height="12" rx="1.6" fill="#0071E3" />
              <rect x="18.2" y="9.5" width="3.2" height="5" rx="1.6" fill="#1D1D1F" />
            </svg>
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink-primary">
              ThoughtOS
            </span>
          </div>

          {/* Center Primary Nav */}
          <nav className="inline-flex items-center gap-0.5 rounded-full bg-subtle p-0.5">
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  data-testid={`nav-${tab.id}`}
                  className={`relative rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                    active ? "text-ink-primary" : "text-ink-secondary hover:text-ink-primary"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="topNavPill"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setDriveOpen(true)}
              title="Car / Hands-Free Drive Mode"
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-subtle hover:text-ink-primary transition"
            >
              <Car className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Drive</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPrefsTab("schedule");
                setPrefsOpen(true);
              }}
              title="Preferences & Life Calibration"
              className="rounded-full p-2 text-ink-secondary hover:bg-subtle hover:text-ink-primary transition"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset demo vault"
              className="hidden rounded-full p-2 text-ink-secondary hover:bg-subtle hover:text-ink-primary sm:inline-flex transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => showToast(exportAllThoughtsBundle(thoughts))}
              className="rounded-full bg-apple-blue px-3.5 py-1.5 text-xs font-medium text-white hover:bg-apple-blueHover transition"
            >
              Export
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
        {activeTab === "inbox" && (
          <>
            <VoiceCapture
              onCapture={async (text) => {
                await handleCapture(text);
              }}
              simulateTranscripts={simulateTranscripts}
              isRouting={isRouting}
              demoMode={demoMode}
            />

            <FocusRings
              stats={stats}
              prefs={prefs}
              onOpenCalibrate={() => {
                setPrefsTab("life");
                setPrefsOpen(true);
              }}
              onOpenDice={() => setActiveTab("dice")}
            />

            {/* Quiet Unified Legend Line */}
            <div className="mx-auto mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-ink-tertiary">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-apple-blue" />
                Work
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-apple-purple" />
                Personal
              </span>
              <span>·</span>
              <span>
                <strong className="font-medium text-ink-secondary">{existingProjects.length}</strong>{" "}
                auto-projects
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    serverOnline ? "bg-apple-green" : "bg-ink-tertiary"
                  }`}
                />
                {serverOnline ? "Connected" : "Offline"}
              </span>
            </div>

            {/* Segmented Control & Search */}
            <div className="mt-10 mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="inline-flex w-fit max-w-full flex-wrap items-center gap-0.5 rounded-full bg-subtle p-1">
                {INTENT_FILTERS.map((f) => {
                  const active = intentFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setIntentFilter(f.id)}
                      data-testid={`filter-${f.id}`}
                      className={`relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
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
                      <span className="relative z-10 flex items-center gap-1.5">
                        <span>{f.label}</span>
                        <span className="tabular-nums text-[11px] text-ink-tertiary">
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
                    className="appearance-none rounded-full bg-subtle py-1.5 pl-3.5 pr-8 text-xs font-medium text-ink-secondary focus:outline-none focus:ring-2 focus:ring-apple-blue/25 cursor-pointer"
                  >
                    <option value="all">All projects</option>
                    {existingProjects.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-2 h-3.5 w-3.5 text-ink-tertiary" />
                </div>

                <div className="relative flex-1 sm:w-52">
                  <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-ink-tertiary" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search"
                    className="w-full rounded-full bg-subtle py-1.5 pl-8 pr-3.5 text-xs text-ink-primary placeholder:text-ink-tertiary focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                  />
                </div>
              </div>
            </div>

            {/* Bento Thought Grid */}
            {filtered.length === 0 ? (
              <motion.div
                key="empty-state"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="rounded-[24px] border border-black/[0.06] bg-white p-14 text-center"
              >
                <p className="text-base font-medium text-ink-primary">No matching thoughts</p>
                <p className="mt-1 text-sm text-ink-secondary">
                  Try clearing your filter or record a new voice thought above.
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="thought-grid"
                layout
                initial={false}
                animate={{ opacity: 1 }}
                className="grid grid-cols-1 gap-5 lg:grid-cols-2"
              >
                <AnimatePresence mode="popLayout">
                  {filtered.map((thought, idx) => (
                    <ThoughtCard
                      key={thought.id}
                      thought={thought}
                      index={idx}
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

        {activeTab === "graph" && (
          <ThoughtGraph
            thoughts={thoughts}
            onDownloadIcs={(t) => handleDownloadIcs(t)}
            onStartSprint={handleStartSprint}
          />
        )}

        {activeTab === "dice" && (
          <DicePomodoro
            thoughts={thoughts}
            prefs={prefs}
            initialPick={dicePick}
            onCompleteSprint={(tid, mid, dur) =>
              void handleCompleteSprintFromTimer(tid, mid, dur)
            }
            onDownloadIcs={handleDownloadIcs}
          />
        )}
      </main>

      {/* Modals */}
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
      />

      {/* Dynamic Island Floating Pill Toast (with 1-click Undo) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.94 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              role="status"
              className="pointer-events-auto flex items-center gap-2.5 rounded-full bg-ink-primary px-4 py-2.5 text-xs font-medium text-white shadow-apple-lg"
            >
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-apple-green text-ink-primary">
                <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
              </span>
              <span className="whitespace-nowrap">{toast.msg}</span>
              {toast.undoId && (
                <button
                  type="button"
                  onClick={() => void handleUndo(toast.undoId!)}
                  className="ml-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-white/25 transition"
                >
                  Undo
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
