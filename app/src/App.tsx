import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, RotateCcw, Check, ChevronDown } from "lucide-react";
import {
  db,
  FALLBACK_DEMO_THOUGHTS,
  FALLBACK_SIMULATE_TRANSCRIPTS,
} from "./db";
import type { IntentType, Thought } from "./types";
import {
  fetchDemoSamples,
  fetchHealth,
  pushToGoogleWorkspace,
  routeTranscript,
} from "./lib/api";
import { exportAllThoughtsBundle, exportThoughtMarkdown } from "./lib/markdown";
import { VoiceCapture } from "./components/VoiceCapture";
import { ThoughtCard } from "./components/ThoughtCard";

const INTENT_FILTERS: { id: "all" | IntentType; label: string }[] = [
  { id: "all", label: "All" },
  { id: "idea", label: "Ideas" },
  { id: "reminder", label: "Reminders" },
  { id: "note", label: "Notes" },
  { id: "chart", label: "Charts" },
  { id: "spec", label: "Specs" },
];

export default function App() {
  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [simulateTranscripts, setSimulateTranscripts] = useState<string[]>(
    FALLBACK_SIMULATE_TRANSCRIPTS
  );
  const [demoMode, setDemoMode] = useState(true);
  const [serverOnline, setServerOnline] = useState(false);
  const [intentFilter, setIntentFilter] = useState<"all" | IntentType>("all");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [isRouting, setIsRouting] = useState(false);
  const [toast, setToast] = useState<string>("");

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? "" : curr));
    }, 3200);
  };

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      const health = await fetchHealth();
      if (mounted && health) {
        setServerOnline(true);
        setDemoMode(health.demo_mode);
      }

      const existing = await db.thoughts.orderBy("created_at").reverse().toArray();
      if (existing.length > 0) {
        if (mounted) setThoughts(existing);
        return;
      }

      const remote = await fetchDemoSamples();
      const seed = remote?.samples || FALLBACK_DEMO_THOUGHTS;
      if (mounted && remote?.simulate_transcripts?.length) {
        setSimulateTranscripts(remote.simulate_transcripts);
      }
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

  const handleCapture = async (transcript: string) => {
    setIsRouting(true);
    try {
      const routed = await routeTranscript(transcript, { demoMode });
      await db.thoughts.put(routed);
      setThoughts((prev) => [routed, ...prev]);
      showToast(
        `Saved as ${routed.intent} · ${Math.round(routed.confidence * 100)}% confidence`
      );
    } catch {
      const localFallback: Thought = {
        id: `local-${Date.now()}`,
        created_at: new Date().toISOString(),
        intent: /remind|tomorrow|friday|due/i.test(transcript) ? "reminder" : "idea",
        title: transcript.split(/\s+/).slice(0, 7).join(" "),
        project_tag: "offline-capture",
        summary: transcript,
        action_items: [],
        due_date: null,
        mermaid_or_chart_data: null,
        confidence: 0.78,
        raw_transcript: transcript,
        provider: "offline-local",
      };
      await db.thoughts.put(localFallback);
      setThoughts((prev) => [localFallback, ...prev]);
      showToast("Saved offline to local vault");
    } finally {
      setIsRouting(false);
    }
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

  const projectTags = useMemo(() => {
    const tags = new Set(thoughts.map((t) => t.project_tag));
    return ["all", ...Array.from(tags).sort()];
  }, [thoughts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return thoughts.filter((t) => {
      if (intentFilter !== "all" && t.intent !== intentFilter) return false;
      if (tagFilter !== "all" && t.project_tag !== tagFilter) return false;
      if (
        q &&
        !`${t.title} ${t.summary} ${t.project_tag} ${t.raw_transcript || ""}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [thoughts, intentFilter, tagFilter, search]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: thoughts.length };
    for (const t of thoughts) {
      map[t.intent] = (map[t.intent] || 0) + 1;
    }
    return map;
  }, [thoughts]);

  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      {/* Frosted Apple-style Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/80 backdrop-blur-2xl">
        <div className="mx-auto flex h-[54px] max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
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

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setDemoMode((v) => !v)}
              className="rounded-full px-3 py-1 text-xs font-medium text-ink-secondary hover:bg-subtle hover:text-ink-primary transition"
            >
              {demoMode ? "Demo Mode" : "Live Router"}
            </button>

            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset demo vault"
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-ink-secondary hover:bg-subtle hover:text-ink-primary transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>

            <button
              type="button"
              onClick={() => showToast(exportAllThoughtsBundle(thoughts))}
              className="rounded-full bg-apple-blue px-3.5 py-1.5 text-xs font-medium text-white hover:bg-apple-blueHover transition"
            >
              Export All
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        {/* Hero Capture */}
        <VoiceCapture
          onCapture={handleCapture}
          simulateTranscripts={simulateTranscripts}
          isRouting={isRouting}
          demoMode={demoMode}
        />

        {/* Quiet Inline Status Line */}
        <div className="mx-auto mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-ink-tertiary">
          <span>
            <strong className="font-medium text-ink-secondary">{thoughts.length}</strong> thoughts
          </span>
          <span>·</span>
          <span>
            <strong className="font-medium text-ink-secondary">{counts.chart || 0}</strong> charts
          </span>
          <span>·</span>
          <span>IndexedDB &amp; Markdown</span>
          <span>·</span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                serverOnline ? "bg-apple-green" : "bg-ink-tertiary"
              }`}
            />
            {serverOnline ? "Local API connected" : "Offline mode"}
          </span>
        </div>

        {/* Segmented Control & Search */}
        <div className="mt-12 mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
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
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                aria-label="Filter by project tag"
                className="appearance-none rounded-full bg-subtle py-1.5 pl-3.5 pr-8 text-xs font-medium text-ink-secondary focus:outline-none focus:ring-2 focus:ring-apple-blue/25 cursor-pointer"
              >
                {projectTags.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag === "all" ? "All projects" : tag}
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
                />
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </main>

      {/* Dynamic Island Floating Pill Toast */}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.94 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              role="status"
              className="pointer-events-auto flex items-center gap-2 rounded-full bg-ink-primary px-4 py-2.5 text-xs font-medium text-white shadow-apple-lg"
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-apple-green text-ink-primary">
                <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
              </span>
              <span className="whitespace-nowrap">{toast}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
