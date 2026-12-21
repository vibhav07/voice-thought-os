import { useEffect, useMemo, useState } from "react";
import {
  AudioLines,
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
        `Routed as ${routed.intent.toUpperCase()} (${Math.round(
          routed.confidence * 100
        )}% conf) in ${routed.latency_ms ?? 1}ms`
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
      showToast("Saved offline to IndexedDB (server unreachable).");
    } finally {
      setIsRouting(false);
    }
  };

  const handleUpdate = async (updated: Thought) => {
    await db.thoughts.put(updated);
    setThoughts((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    showToast("Saved thought updates locally.");
  };

  const handleDelete = async (id: string) => {
    await db.thoughts.delete(id);
    setThoughts((prev) => prev.filter((t) => t.id !== id));
    showToast("Removed thought from vault.");
  };

  const handleExportMarkdown = async (thought: Thought) => {
    const msg = await exportThoughtMarkdown(thought);
    showToast(msg);
  };

  const handlePushGoogle = async (thought: Thought) => {
    try {
      const res = await pushToGoogleWorkspace(thought, demoMode);
      const updated = { ...thought, synced_google: res.status === "synced" || res.status === "simulated" };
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
    showToast("Demo Inbox reset to 8 pre-seeded voice captures.");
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
    <div className="min-h-screen bg-charcoal-950 text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-charcoal-800 bg-charcoal-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-volt-500 text-charcoal-950 shadow-md shadow-volt-500/20">
              <AudioLines className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                voice-thought-os
              </h1>
              <p className="text-[11px] text-slate-400">
                Zero-Friction Voice Capture • Strict JSON Router • $0 Stack
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDemoMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                demoMode
                  ? "border-volt-500/50 bg-volt-500/15 text-volt-400"
                  : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              }`}
            >
              <Cpu className="h-3 w-3" />
              {demoMode ? "DEMO_MODE=true" : "Live LLM Router"}
            </button>

            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset 8 demo thoughts"
              className="inline-flex items-center gap-1 rounded-lg border border-charcoal-700 bg-charcoal-900 px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>

            <button
              type="button"
              onClick={() => showToast(exportAllThoughtsBundle(thoughts))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-volt-500 px-3 py-1.5 text-xs font-bold text-charcoal-950 hover:bg-volt-400 transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export All (.md)
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        {/* Voice Capture */}
        <VoiceCapture
          onCapture={handleCapture}
          simulateTranscripts={simulateTranscripts}
          isRouting={isRouting}
          demoMode={demoMode}
        />

        {/* Stats Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-charcoal-800 bg-charcoal-900/70 px-4 py-3">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Vault Items</p>
            <p className="mt-1 text-xl font-bold text-white">{thoughts.length}</p>
          </div>
          <div className="rounded-xl border border-charcoal-800 bg-charcoal-900/70 px-4 py-3">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Charts & Flows</p>
            <p className="mt-1 text-xl font-bold text-volt-400">{counts.chart || 0}</p>
          </div>
          <div className="rounded-xl border border-charcoal-800 bg-charcoal-900/70 px-4 py-3">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Storage Mode</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-emerald-300">
              <Database className="h-3.5 w-3.5" />
              IndexedDB + .md
            </p>
          </div>
          <div className="rounded-xl border border-charcoal-800 bg-charcoal-900/70 px-4 py-3">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">API Proxy</p>
            <p className="mt-1 text-sm font-semibold text-slate-200">
              {serverOnline ? "Connected (:3001)" : "Offline-First Local"}
            </p>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {INTENT_FILTERS.map((f) => {
              const active = intentFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setIntentFilter(f.id)}
                  data-testid={`filter-${f.id}`}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    active
                      ? "bg-volt-500 text-charcoal-950 font-bold"
                      : "border border-charcoal-700 bg-charcoal-900 text-slate-300 hover:text-white"
                  }`}
                >
                  {f.label}{" "}
                  <span className={active ? "text-charcoal-800" : "text-slate-500"}>
                    {counts[f.id] || 0}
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
              className="rounded-lg border border-charcoal-700 bg-charcoal-900 px-2.5 py-1.5 text-xs font-mono text-slate-200 focus:border-volt-500 focus:outline-none"
            >
              {projectTags.map((tag) => (
                <option key={tag} value={tag}>
                  {tag === "all" ? "All projects" : `#${tag}`}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-52">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search vault…"
                className="w-full rounded-lg border border-charcoal-700 bg-charcoal-900 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-volt-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Thought Feed */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-charcoal-700 bg-charcoal-900/40 p-10 text-center">
            <p className="text-sm text-slate-400">
              No thoughts match the current filter. Try clearing search or capturing a new voice note.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filtered.map((thought) => (
              <ThoughtCard
                key={thought.id}
                thought={thought}
                onUpdate={(u) => void handleUpdate(u)}
                onDelete={(id) => void handleDelete(id)}
                onExportMarkdown={(t) => void handleExportMarkdown(t)}
                onPushGoogle={(t) => void handlePushGoogle(t)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-volt-500/50 bg-charcoal-900 px-4 py-2.5 text-xs font-medium text-white shadow-2xl shadow-black/60"
        >
          <CheckCircle2 className="h-4 w-4 text-volt-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
