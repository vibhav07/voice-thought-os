import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, RefreshCw, ArrowRight, Clock, Loader2, Download } from "lucide-react";
import type { RawTranscript, Thought } from "../types";
import { resolveCardIcon } from "../lib/cardIcons";

interface RawTranscriptsViewProps {
  recordings: RawTranscript[];
  thoughts: Thought[];
  isRouting: boolean;
  onRestructure: (recording: RawTranscript) => Promise<void>;
  onSaveFile: (recording: RawTranscript, children: Thought[]) => void;
  onSelectThought: (thought: Thought) => void;
}

function formatEngineLabel(engine: string): { label: string; isFallback: boolean } {
  if (engine === "edge-qwen2.5") return { label: "Qwen2.5-0.5B", isFallback: false };
  if (engine === "edge-smollm2") return { label: "SmolLM2", isFallback: false };
  if (engine === "supabase-edge-groq") return { label: "Edge · Groq", isFallback: false };
  if (engine === "supabase-edge-gemini") return { label: "Edge · Gemini", isFallback: false };
  if (engine === "supabase-edge-fallback") return { label: "Edge · Smart", isFallback: false };
  if (engine === "gemini-direct") return { label: "Gemini", isFallback: false };
  if (engine === "on-device-fallback") return { label: "Fallback", isFallback: true };
  if (engine === "demo") return { label: "Demo", isFallback: false };
  return { label: "Instant", isFallback: false };
}

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function RawTranscriptsView({
  recordings,
  thoughts,
  isRouting,
  onRestructure,
  onSaveFile,
  onSelectThought,
}: RawTranscriptsViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  if (recordings.length === 0) {
    return (
      <div className="rounded-[24px] border border-black/[0.06] bg-white px-6 py-12 text-center shadow-apple-sm">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-subtle text-ink-tertiary">
          <Mic className="h-5 w-5" />
        </div>
        <h3 className="mt-3 text-sm font-semibold text-ink-primary">
          No raw transcripts yet
        </h3>
        <p className="mt-1 text-xs text-ink-secondary">
          Speak or type above — every original transcript is preserved here and linked to its structured ideas.
        </p>
      </div>
    );
  }

  const handleRerun = async (rec: RawTranscript) => {
    setBusyId(rec.id);
    try {
      await onRestructure(rec);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3" data-testid="raw-transcripts-list">
      <AnimatePresence mode="popLayout">
        {recordings.map((rec) => {
          const children = thoughts.filter(
            (t) => t.recording_id === rec.id || rec.thought_ids.includes(t.id)
          );
          const badge = formatEngineLabel(rec.engine);
          const spinning = busyId === rec.id || (isRouting && busyId === rec.id);

          return (
            <motion.article
              key={rec.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.22 }}
              data-testid="raw-transcript-card"
              className="apple-card rounded-[24px] p-5"
            >
              {/* Top Meta Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-tertiary">
                  <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2.5 py-0.5 font-medium text-ink-secondary">
                    <Mic className="h-3 w-3 text-apple-blue" />
                    Raw Transcript
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatTimestamp(rec.created_at)}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      badge.isFallback
                        ? "bg-amber-500/15 text-amber-700"
                        : "bg-apple-blue/[0.08] text-apple-blue"
                    }`}
                  >
                    {badge.label}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="raw-save-file-btn"
                    onClick={() => onSaveFile(rec, children)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1.5 text-[11px] font-semibold text-ink-secondary hover:bg-black/[0.07] hover:text-ink-primary transition"
                  >
                    <Download className="h-3 w-3" />
                    Save .md
                  </button>
                  <button
                    type="button"
                    data-testid="restructure-btn"
                    disabled={spinning || isRouting}
                    onClick={() => void handleRerun(rec)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1.5 text-[11px] font-semibold text-ink-primary hover:bg-black/[0.07] disabled:opacity-50 transition"
                  >
                    {spinning ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                    Re-structure
                  </button>
                </div>
              </div>

              {/* Exact Raw Transcript Text */}
              <p className="mt-3 text-sm leading-relaxed text-ink-primary">
                “{rec.transcript}”
              </p>

              {/* Linked Structured Items */}
              <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-black/[0.05] pt-3">
                <span className="inline-flex items-center gap-1 pr-1 text-[11px] font-semibold text-ink-tertiary">
                  <ArrowRight className="h-3 w-3" />
                  {children.length} {children.length === 1 ? "idea" : "ideas"}
                </span>
                {children.map((item) => {
                  const Icon = resolveCardIcon({
                    title: item.title,
                    projectName: item.project_name,
                    projectTag: item.project_tag,
                    intent: item.intent,
                    domain: item.domain,
                    chartType: item.mermaid_or_chart_data?.type,
                  }).icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectThought(item)}
                      className={`inline-flex max-w-[240px] items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition hover:opacity-80 ${
                        item.domain === "work"
                          ? "bg-apple-blue/[0.09] text-apple-blue"
                          : "bg-apple-purple/[0.09] text-apple-purple"
                      }`}
                    >
                      <Icon className="h-3 w-3 shrink-0" strokeWidth={2.1} />
                      <span className="truncate">{item.title}</span>
                    </button>
                  );
                })}
              </div>
            </motion.article>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
