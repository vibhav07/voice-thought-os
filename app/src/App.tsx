import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Download,
  Search,
  Database,
  Cpu,
  RotateCcw,
  CheckCircle2,
} from "lucide-react";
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
import { ArenaBackdrop, BrandCrest } from "./components/CourtGuitarArt";

const INTENT_FILTERS: { id: "all" | IntentType; label: string }[] = [
  { id: "all", label: "All Plays" },
  { id: "idea", label: "Riffs" },
  { id: "reminder", label: "Shot Clock" },
  { id: "note", label: "Playbook" },
  { id: "chart", label: "Charts" },
  { id: "spec", label: "Blueprints" },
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
    }, 3600);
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
        `Swish! Routed as ${routed.intent.toUpperCase()} (${Math.round(
          routed.confidence * 100
        )}%) in ${routed.latency_ms ?? 1}ms`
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
      showToast("Saved offline to IndexedDB (amp proxy unreachable).");
    } finally {
      setIsRouting(false);
    }
  };

  const handleUpdate = async (updated: Thought) => {
    await db.thoughts.put(updated);
    setThoughts((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    showToast("Playbook updated locally.");
  };

  const handleDelete = async (id: string) => {
    await db.thoughts.delete(id);
    setThoughts((prev) => prev.filter((t) => t.id !== id));
    showToast("Removed thought from locker.");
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
      showToast("Google sync unavailable — start the server or configure Apps Script webhook.");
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
    showToast("Locker reset to 8 pre-seeded voice plays.");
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
    <div className="relative min-h-screen bg-arena-950 text-chalk-100">
      {/* Custom SVG Half-Court & Guitar Fretboard Atmospheric Backdrop */}
      <ArenaBackdrop />

      {/* Vintage Amp Head / Arena Scoreboard Header */}
      <header className="sticky top-0 z-30 border-b border-arena-700/80 bg-arena-950/82 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3.5">
            <motion.div
              whileHover={{ rotate: 18, scale: 1.06 }}
              transition={{ type: "spring", stiffness: 300, damping: 16 }}
            >
              <BrandCrest />
            </motion.div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-display text-2xl font-bold uppercase tracking-wider text-chalk-50 leading-none">
                  voice-thought-os
                </h1>
                {/* Live mini guitar-amp equalizer */}
                <div className="hidden items-end gap-0.5 h-3.5 sm:flex" aria-hidden="true">
                  {[0.1, 0.35, 0.2, 0.5, 0.15].map((delay, i) => (
                    <span
                      key={i}
                      className={`w-0.5 rounded-full ${
                        isRouting ? "bg-court-400" : "bg-brass-400/75"
                      } eq-bar`}
                      style={{
                        height: "100%",
                        animationDelay: `${delay}s`,
                        animationDuration: isRouting ? "0.42s" : "1.15s",
                      }}
                    />
                  ))}
                </div>
              </div>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-brass-300/85">
                Hardwood Speed • Studio Sound • $0 Open Stack
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDemoMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider transition ${
                demoMode
                  ? "border-brass-400/50 bg-brass-500/12 text-brass-300"
                  : "border-turf-400/45 bg-turf-500/12 text-turf-400"
              }`}
            >
              <Cpu className="h-3 w-3" />
              {demoMode ? "DEMO_MODE=true" : "Live LLM"}
            </button>

            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset 8 demo plays"
              className="inline-flex items-center gap-1 rounded-xl border border-arena-700 bg-arena-900 px-3 py-1.5 text-xs font-semibold text-chalk-200 hover:border-court-400/60 hover:text-chalk-50 transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => showToast(exportAllThoughtsBundle(thoughts))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-court-500 to-brass-400 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-arena-950 shadow-leather hover:brightness-110 transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export (.md)
            </motion.button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Studio & Court Capture Stage */}
        <VoiceCapture
          onCapture={handleCapture}
          simulateTranscripts={simulateTranscripts}
          isRouting={isRouting}
          demoMode={demoMode}
        />

        {/* Arena Scoreboard & Vintage Amp Telemetry Strip */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08, type: "spring", stiffness: 220, damping: 24 }}
          className="grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          <div className="rounded-2xl border border-arena-700/90 bg-arena-900/90 px-4 py-3 amp-grill shadow-amp">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-chalk-400">
              Total Plays
            </p>
            <p className="shot-clock-text mt-0.5 text-3xl font-bold text-chalk-50 leading-none">
              {String(thoughts.length).padStart(2, "0")}
            </p>
          </div>

          <div className="rounded-2xl border border-arena-700/90 bg-arena-900/90 px-4 py-3 amp-grill shadow-amp">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-chalk-400">
              Court Charts
            </p>
            <p className="shot-clock-text mt-0.5 text-3xl font-bold text-court-400 leading-none">
              {String(counts.chart || 0).padStart(2, "0")}
            </p>
          </div>

          <div className="rounded-2xl border border-arena-700/90 bg-arena-900/90 px-4 py-3 amp-grill shadow-amp">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-chalk-400">
              Vault Deck
            </p>
            <p className="mt-1.5 flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-wider text-brass-300">
              <Database className="h-4 w-4 text-brass-400" />
              IndexedDB + .md
            </p>
          </div>

          <div className="rounded-2xl border border-arena-700/90 bg-arena-900/90 px-4 py-3 amp-grill shadow-amp">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-chalk-400">
              Amp Proxy
            </p>
            <p className="mt-1.5 flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-wider text-chalk-100">
              <span
                className={`h-2 w-2 rounded-full ${
                  serverOnline ? "bg-turf-400 shadow-[0_0_8px_#6EE7B7]" : "bg-court-400"
                }`}
              />
              {serverOnline ? "Online (:3001)" : "Offline Vault"}
            </p>
          </div>
        </motion.section>

        {/* Fluid Sliding Filter Bar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-arena-700/80 bg-arena-900/80 p-1.5 backdrop-blur">
            {INTENT_FILTERS.map((f) => {
              const active = intentFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setIntentFilter(f.id)}
                  data-testid={`filter-${f.id}`}
                  className={`relative rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                    active ? "text-arena-950" : "text-chalk-300 hover:text-chalk-50"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="activeFilterPill"
                      transition={{ type: "spring", stiffness: 380, damping: 28 }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-court-500 to-brass-400 shadow-leather"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <span>{f.label}</span>
                    <span
                      className={`font-mono text-[10px] ${
                        active ? "text-arena-950/75" : "text-chalk-400"
                      }`}
                    >
                      {counts[f.id] || 0}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              aria-label="Filter by project tag"
              className="rounded-xl border border-arena-700 bg-arena-900 px-3 py-2 font-mono text-xs text-chalk-200 focus:border-court-400 focus:outline-none"
            >
              {projectTags.map((tag) => (
                <option key={tag} value={tag}>
                  {tag === "all" ? "All tags" : `#${tag}`}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-chalk-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search playbook…"
                className="w-full rounded-xl border border-arena-700 bg-arena-900 py-2 pl-9 pr-3 text-xs text-chalk-100 placeholder:text-chalk-400/70 focus:border-court-400 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Animated Thought Feed */}
        {filtered.length === 0 ? (
          <motion.div
            key="empty-state"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="rounded-3xl border border-dashed border-arena-700 bg-arena-900/40 p-12 text-center"
          >
            <p className="font-display text-lg uppercase tracking-wider text-chalk-300">
              Empty Setlist
            </p>
            <p className="mt-1 text-xs text-chalk-400">
              No thoughts match this filter. Clear search or drop a new voice play above.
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

      {/* Spring Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 360, damping: 24 }}
            role="status"
            className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-2xl border border-brass-400/60 bg-arena-900/95 px-4 py-3 text-xs font-semibold text-chalk-50 shadow-2xl shadow-black/75 backdrop-blur"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-court-400" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
