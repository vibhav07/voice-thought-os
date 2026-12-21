import { useState } from "react";
import {
  Lightbulb,
  Bell,
  FileText,
  BarChart3,
  Layers,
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

interface ThoughtCardProps {
  thought: Thought;
  onUpdate: (updated: Thought) => void;
  onDelete: (id: string) => void;
  onExportMarkdown: (thought: Thought) => void;
  onPushGoogle: (thought: Thought) => void;
}

const INTENT_META: Record<
  IntentType,
  { label: string; icon: typeof Lightbulb; classes: string }
> = {
  idea: {
    label: "Idea",
    icon: Lightbulb,
    classes: "bg-volt-500/15 text-volt-400 border-volt-500/35",
  },
  reminder: {
    label: "Reminder",
    icon: Bell,
    classes: "bg-amber-500/15 text-amber-300 border-amber-500/35",
  },
  note: {
    label: "Note",
    icon: FileText,
    classes: "bg-sky-500/15 text-sky-300 border-sky-500/35",
  },
  chart: {
    label: "Chart",
    icon: BarChart3,
    classes: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
  },
  spec: {
    label: "Spec",
    icon: Layers,
    classes: "bg-violet-500/15 text-violet-300 border-violet-500/35",
  },
};

export function ThoughtCard({
  thought,
  onUpdate,
  onDelete,
  onExportMarkdown,
  onPushGoogle,
}: ThoughtCardProps) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(thought.title);
  const [draftSummary, setDraftSummary] = useState(thought.summary);
  const [draftTag, setDraftTag] = useState(thought.project_tag);
  const [draftIntent, setDraftIntent] = useState<IntentType>(thought.intent);

  const meta = INTENT_META[thought.intent] || INTENT_META.idea;
  const Icon = meta.icon;
  const lowConfidence = thought.confidence < 0.75;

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
    <article
      data-testid="thought-card"
      data-intent={thought.intent}
      className="flex flex-col rounded-2xl border border-charcoal-700/90 bg-charcoal-900 p-4 shadow-lg shadow-black/25 hover:border-charcoal-700 transition"
    >
      {/* Top Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.classes}`}
          >
            <Icon className="h-3 w-3" />
            {meta.label}
          </span>
          <span className="rounded-full bg-charcoal-800 px-2.5 py-0.5 text-[11px] font-mono text-slate-300">
            #{thought.project_tag}
          </span>
          {lowConfidence && (
            <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/40 bg-orange-500/10 px-2 py-0.5 text-[10px] font-medium text-orange-300">
              <AlertTriangle className="h-3 w-3" />
              Review
            </span>
          )}
        </div>

        <span
          className="text-[11px] font-mono text-slate-400"
          title="Router confidence score"
        >
          {Math.round(thought.confidence * 100)}% conf
        </span>
      </div>

      {/* Body / Inline Editor */}
      {editing ? (
        <div className="mt-3 space-y-2.5">
          <input
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            className="w-full rounded-lg border border-charcoal-700 bg-charcoal-950 px-2.5 py-1.5 text-sm font-semibold text-white focus:border-volt-500 focus:outline-none"
          />
          <textarea
            value={draftSummary}
            onChange={(e) => setDraftSummary(e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-charcoal-700 bg-charcoal-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-volt-500 focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <select
              value={draftIntent}
              onChange={(e) => setDraftIntent(e.target.value as IntentType)}
              className="rounded-lg border border-charcoal-700 bg-charcoal-950 px-2.5 py-1 text-xs text-slate-200"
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
              className="flex-1 rounded-lg border border-charcoal-700 bg-charcoal-950 px-2.5 py-1 text-xs font-mono text-slate-200"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1 rounded-lg border border-charcoal-700 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
            >
              <X className="h-3 w-3" /> Cancel
            </button>
            <button
              type="button"
              onClick={saveEdit}
              className="inline-flex items-center gap-1 rounded-lg bg-volt-500 px-2.5 py-1 text-xs font-bold text-charcoal-950 hover:bg-volt-400"
            >
              <Check className="h-3 w-3" /> Save
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <h3 className="text-base font-semibold leading-snug text-white">
            {thought.title}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
            {thought.summary}
          </p>
        </div>
      )}

      {/* Due date */}
      {thought.due_date && (
        <div className="mt-2.5 inline-flex w-fit items-center gap-1.5 rounded-md bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-300">
          <Calendar className="h-3.5 w-3.5" />
          Due: {thought.due_date}
        </div>
      )}

      {/* Auto-rendered Chart / Mermaid */}
      {thought.mermaid_or_chart_data && (
        <ChartRenderer viz={thought.mermaid_or_chart_data} />
      )}

      {/* Action Items */}
      {thought.action_items && thought.action_items.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-t border-charcoal-800 pt-2.5">
          {thought.action_items.map((item, idx) => {
            const checked = thought.checked_items?.includes(idx) ?? false;
            return (
              <li key={idx} className="flex items-start gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleCheck(idx)}
                  className="mt-0.5 h-3.5 w-3.5 rounded border-charcoal-700 bg-charcoal-950 accent-volt-500"
                />
                <span className={checked ? "line-through text-slate-500" : ""}>{item}</span>
              </li>
            );
          })}
        </ul>
      )}

      {/* Footer Actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-charcoal-800 pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onExportMarkdown(thought)}
            className="inline-flex items-center gap-1 rounded-lg border border-charcoal-700 bg-charcoal-850 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-volt-500/60 hover:text-volt-400 transition"
          >
            <Download className="h-3 w-3" />
            Markdown
          </button>
          <button
            type="button"
            onClick={() => onPushGoogle(thought)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
              thought.synced_google
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-charcoal-700 bg-charcoal-850 text-slate-200 hover:border-sky-500/60 hover:text-sky-300"
            }`}
          >
            <CloudUpload className="h-3 w-3" />
            {thought.synced_google ? "Synced" : "Google Sync"}
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            title="Inline edit"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-charcoal-800 hover:text-white transition"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(thought.id)}
            title="Delete thought"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/15 hover:text-red-400 transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
