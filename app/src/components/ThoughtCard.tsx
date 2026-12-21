import { forwardRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Download,
  CloudUpload,
  Pencil,
  Check,
  X,
  Trash2,
  Calendar,
  AlertTriangle,
} from "lucide-react";
import type { IntentType, Thought } from "../types";
import { ChartRenderer } from "./ChartRenderer";
import { IntentEmblem } from "./CourtGuitarArt";

interface ThoughtCardProps {
  thought: Thought;
  index: number;
  onUpdate: (updated: Thought) => void;
  onDelete: (id: string) => void;
  onExportMarkdown: (thought: Thought) => void;
  onPushGoogle: (thought: Thought) => void;
}

const INTENT_META: Record<IntentType, { label: string; badge: string; bar: string }> = {
  idea: {
    label: "Riff / Idea",
    badge: "bg-brass-500/15 text-brass-300 border-brass-400/40",
    bar: "from-brass-400 to-court-400",
  },
  reminder: {
    label: "Shot Clock",
    badge: "bg-court-500/18 text-court-300 border-court-400/45",
    bar: "from-court-500 to-brass-400",
  },
  note: {
    label: "Playbook Note",
    badge: "bg-chalk-100/10 text-chalk-100 border-chalk-300/30",
    bar: "from-chalk-200 to-brass-400",
  },
  chart: {
    label: "Court Chart",
    badge: "bg-turf-500/15 text-turf-400 border-turf-400/35",
    bar: "from-turf-400 to-brass-400",
  },
  spec: {
    label: "Blueprint Spec",
    badge: "bg-amber-600/18 text-amber-200 border-amber-400/35",
    bar: "from-amber-400 to-court-500",
  },
};

export const ThoughtCard = forwardRef<HTMLElement, ThoughtCardProps>(function ThoughtCard(
  {
    thought,
    index,
    onUpdate,
    onDelete,
    onExportMarkdown,
    onPushGoogle,
  },
  ref
) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(thought.title);
  const [draftSummary, setDraftSummary] = useState(thought.summary);
  const [draftTag, setDraftTag] = useState(thought.project_tag);
  const [draftIntent, setDraftIntent] = useState<IntentType>(thought.intent);

  const meta = INTENT_META[thought.intent] || INTENT_META.idea;
  const lowConfidence = thought.confidence < 0.75;
  const confPct = Math.round(thought.confidence * 100);

  const toggleCheck = (idx: number) => {
    const existing = new Set(thought.checked_items || []);
    if (existing.has(idx)) existing.delete(idx);
    else existing.add(idx);
    onUpdate({ ...thought, checked_items: Array.from(existing) });
  };

  const saveEdit = () => {
    onUpdate({
      ...thought,
      title: draftTitle.trim() || thought.title,
      summary: draftSummary.trim() || thought.summary,
      project_tag: draftTag.trim().toLowerCase().replace(/\s+/g, "-") || thought.project_tag,
      intent: draftIntent,
    });
    setEditing(false);
  };

  return (
    <motion.article
      ref={ref}
      layout
      initial={{ opacity: 0, y: 16, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95, y: -8 }}
      transition={{
        opacity: { duration: 0.24, ease: "easeOut" },
        y: { type: "spring", stiffness: 320, damping: 26 },
        scale: { type: "spring", stiffness: 320, damping: 26 },
        layout: { type: "spring", stiffness: 300, damping: 28 },
      }}
      whileHover={{ y: -3 }}
      data-testid="thought-card"
      data-intent={thought.intent}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-arena-700 bg-arena-900 p-4 sm:p-5 shadow-arena hardwood-panel fret-edge hover:border-court-500/65 transition-colors"
    >
      {/* Subtle corner spotlight glow on hover */}
      <div
        className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full opacity-0 blur-2xl group-hover:opacity-25 transition-opacity duration-500"
        style={{ background: "radial-gradient(circle, #FB923C 0%, transparent 70%)" }}
        aria-hidden="true"
      />

      {/* Top Row */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${meta.badge}`}
          >
            <IntentEmblem intent={thought.intent} className="h-3.5 w-3.5" />
            {meta.label}
          </span>
          <span className="rounded-full border border-arena-700 bg-arena-950/80 px-2.5 py-0.5 text-[10px] font-mono text-chalk-300">
            #{thought.project_tag}
          </span>
          {lowConfidence && (
            <span className="inline-flex items-center gap-1 rounded-full border border-court-400/50 bg-court-500/15 px-2 py-0.5 text-[10px] font-bold text-court-300">
              <AlertTriangle className="h-3 w-3" />
              Review
            </span>
          )}
        </div>

        {/* Mini shot-clock confidence meter */}
        <div className="flex items-center gap-2" title="Router confidence score">
          <div className="h-1.5 w-14 overflow-hidden rounded-full bg-arena-800">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${confPct}%` }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className={`h-full rounded-full bg-gradient-to-r ${meta.bar}`}
            />
          </div>
          <span className="font-mono text-[10px] font-semibold text-chalk-300">{confPct}%</span>
        </div>
      </div>

      {/* Body / Inline Editor */}
      {editing ? (
        <div className="relative z-10 mt-3.5 space-y-2.5">
          <input
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            className="w-full rounded-xl border border-arena-700 bg-arena-950 px-3 py-2 text-sm font-bold text-chalk-50 focus:border-court-400 focus:outline-none"
          />
          <textarea
            value={draftSummary}
            onChange={(e) => setDraftSummary(e.target.value)}
            rows={3}
            className="w-full rounded-xl border border-arena-700 bg-arena-950 px-3 py-2 text-xs text-chalk-200 focus:border-court-400 focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <select
              value={draftIntent}
              onChange={(e) => setDraftIntent(e.target.value as IntentType)}
              className="rounded-xl border border-arena-700 bg-arena-950 px-2.5 py-1.5 text-xs text-chalk-100"
            >
              <option value="idea">Idea</option>
              <option value="reminder">Reminder</option>
              <option value="note">Note</option>
              <option value="chart">Chart</option>
              <option value="spec">Spec</option>
            </select>
            <input
              value={draftTag}
              onChange={(e) => setDraftTag(e.target.value)}
              placeholder="project-tag"
              className="flex-1 rounded-xl border border-arena-700 bg-arena-950 px-2.5 py-1.5 text-xs font-mono text-chalk-100"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1 rounded-lg border border-arena-700 px-2.5 py-1 text-xs text-chalk-300 hover:text-chalk-50"
            >
              <X className="h-3 w-3" /> Cancel
            </button>
            <button
              type="button"
              onClick={saveEdit}
              className="inline-flex items-center gap-1 rounded-lg bg-brass-400 px-3 py-1 text-xs font-bold text-arena-950 hover:bg-brass-300"
            >
              <Check className="h-3 w-3" /> Save
            </button>
          </div>
        </div>
      ) : (
        <div className="relative z-10 mt-3.5">
          <h3 className="font-display text-xl font-semibold leading-tight tracking-wide text-chalk-50">
            {thought.title}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-chalk-300">
            {thought.summary}
          </p>
        </div>
      )}

      {/* Due date badge */}
      {thought.due_date && (
        <div className="relative z-10 mt-3 inline-flex w-fit items-center gap-1.5 rounded-lg border border-court-500/40 bg-court-600/15 px-2.5 py-1 text-xs font-semibold text-court-300">
          <Calendar className="h-3.5 w-3.5" />
          Due: {thought.due_date}
        </div>
      )}

      {/* Auto-rendered Chart / Mermaid */}
      {thought.mermaid_or_chart_data && (
        <div className="relative z-10">
          <ChartRenderer viz={thought.mermaid_or_chart_data} />
        </div>
      )}

      {/* Action Items */}
      {thought.action_items && thought.action_items.length > 0 && (
        <ul className="relative z-10 mt-3.5 space-y-1.5 border-t border-arena-800 pt-3">
          {thought.action_items.map((item, idx) => {
            const checked = thought.checked_items?.includes(idx) ?? false;
            return (
              <li key={idx} className="flex items-start gap-2.5 text-xs text-chalk-200">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleCheck(idx)}
                  className="mt-0.5 h-3.5 w-3.5 rounded border-arena-600 bg-arena-950 accent-court-500 cursor-pointer"
                />
                <span className={checked ? "line-through text-chalk-400/60" : ""}>{item}</span>
              </li>
            );
          })}
        </ul>
      )}

      {/* Footer Actions */}
      <div className="relative z-10 mt-auto pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-arena-800 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => onExportMarkdown(thought)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-arena-700 bg-arena-850 px-2.5 py-1.5 text-[11px] font-semibold text-chalk-200 hover:border-brass-400/60 hover:text-brass-300 transition"
            >
              <Download className="h-3 w-3" />
              Markdown
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => onPushGoogle(thought)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                thought.synced_google
                  ? "border-turf-400/45 bg-turf-500/15 text-turf-400"
                  : "border-arena-700 bg-arena-850 text-chalk-200 hover:border-court-400/60 hover:text-court-300"
              }`}
            >
              <CloudUpload className="h-3 w-3" />
              {thought.synced_google ? "Synced" : "Google Sync"}
            </motion.button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              title="Inline edit"
              className="rounded-lg p-1.5 text-chalk-400 hover:bg-arena-800 hover:text-brass-300 transition"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(thought.id)}
              title="Delete thought"
              className="rounded-lg p-1.5 text-chalk-400 hover:bg-red-500/15 hover:text-red-400 transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
});
