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
  AlertCircle,
  Play,
  Lock,
} from "lucide-react";
import type { IntentType, Thought } from "../types";
import { ChartRenderer } from "./ChartRenderer";
import { CardIcon } from "./CardIcon";
import { getCookieMeta, is30mUnlocked } from "../lib/cookie";

interface ThoughtCardProps {
  thought: Thought;
  index: number;
  cookiesCompleted: number;
  isJustArrived?: boolean;
  onUpdate: (updated: Thought) => void;
  onDelete: (id: string) => void;
  onExportMarkdown: (thought: Thought) => void;
  onPushGoogle: (thought: Thought) => void;
  onDownloadIcs: (thought: Thought) => void;
  onToggleMicroTask: (thoughtId: string, taskId: string) => void;
  onStartSprint: (thought: Thought, taskId?: string) => void;
}

const INTENT_META: Record<IntentType, { label: string; dot: string }> = {
  idea: { label: "Idea", dot: "bg-apple-orange" },
  reminder: { label: "Reminder", dot: "bg-apple-red" },
  note: { label: "Note", dot: "bg-apple-indigo" },
  chart: { label: "Chart", dot: "bg-apple-blue" },
  spec: { label: "Spec", dot: "bg-apple-purple" },
};

export const ThoughtCard = forwardRef<HTMLElement, ThoughtCardProps>(function ThoughtCard(
  {
    thought,
    cookiesCompleted,
    isJustArrived = false,
    onUpdate,
    onDelete,
    onExportMarkdown,
    onPushGoogle,
    onDownloadIcs,
    onToggleMicroTask,
    onStartSprint,
  },
  ref
) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(thought.title);
  const [draftSummary, setDraftSummary] = useState(thought.summary);
  const [draftTag, setDraftTag] = useState(thought.project_tag);
  const [draftIntent, setDraftIntent] = useState<IntentType>(thought.intent);

  const meta = INTENT_META[thought.intent] || INTENT_META.idea;
  const isWork = thought.domain === "work";
  const lowConfidence = thought.confidence < 0.75;
  const confPct = Math.round(thought.confidence * 100);
  const cookies = thought.micro_tasks || [];
  const unlocked30 = is30mUnlocked(cookiesCompleted);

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
      initial={{ opacity: 0, y: 14, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{
        opacity: { duration: 0.22, ease: "easeOut" },
        y: { type: "spring", stiffness: 320, damping: 28 },
        layout: { type: "spring", stiffness: 320, damping: 30 },
      }}
      data-testid="thought-card"
      data-intent={thought.intent}
      className={`apple-card flex flex-col rounded-[24px] p-6 transition-all duration-700 ${
        isJustArrived
          ? isWork
            ? "ring-2 ring-apple-blue/30 shadow-[0_8px_32px_rgba(0,113,227,0.12)]"
            : "ring-2 ring-apple-purple/30 shadow-[0_8px_32px_rgba(175,82,222,0.12)]"
          : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              isWork
                ? "bg-apple-blue/[0.08] text-apple-blue"
                : "bg-apple-purple/[0.09] text-apple-purple"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isWork ? "bg-apple-blue" : "bg-apple-purple"
              }`}
            />
            {isWork ? "Work" : "Personal"}
          </span>

          <span className="font-medium text-ink-primary">
            {thought.project_name || thought.project_tag}
          </span>
          <span className="text-ink-tertiary">·</span>
          <span className="inline-flex items-center gap-1 text-ink-secondary">
            <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
            {meta.label}
          </span>
          {lowConfidence && (
            <span className="inline-flex items-center gap-1 rounded-full bg-apple-orange/10 px-2 py-0.5 text-[11px] font-medium text-[#C93400]">
              <AlertCircle className="h-3 w-3" />
              Review
            </span>
          )}
        </div>
        <span className="text-xs tabular-nums text-ink-tertiary">{confPct}%</span>
      </div>

      {editing ? (
        <div className="mt-4 space-y-3">
          <input
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            className="w-full rounded-xl border border-black/10 bg-subtle px-3 py-2 text-base font-semibold text-ink-primary focus:border-apple-blue focus:outline-none"
          />
          <textarea
            value={draftSummary}
            onChange={(e) => setDraftSummary(e.target.value)}
            rows={3}
            className="w-full rounded-xl border border-black/10 bg-subtle px-3 py-2 text-sm text-ink-body focus:border-apple-blue focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <select
              value={draftIntent}
              onChange={(e) => setDraftIntent(e.target.value as IntentType)}
              className="rounded-xl border border-black/10 bg-subtle px-3 py-1.5 text-xs text-ink-primary"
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
              className="flex-1 rounded-xl border border-black/10 bg-subtle px-3 py-1.5 text-xs text-ink-primary"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1 rounded-full bg-subtle px-3.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink-primary"
            >
              <X className="h-3 w-3" /> Cancel
            </button>
            <button
              type="button"
              onClick={saveEdit}
              className="inline-flex items-center gap-1 rounded-full bg-apple-blue px-3.5 py-1.5 text-xs font-medium text-white hover:bg-apple-blueHover"
            >
              <Check className="h-3 w-3" /> Save
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3.5">
          <div className="flex items-start gap-3">
            <CardIcon
              title={thought.title}
              projectName={thought.project_name}
              projectTag={thought.project_tag}
              intent={thought.intent}
              domain={thought.domain}
              chartType={thought.mermaid_or_chart_data?.type}
              size="md"
              className="mt-0.5"
            />
            <h3 className="min-w-0 flex-1 text-[19px] font-semibold leading-snug tracking-[-0.02em] text-ink-primary">
              {thought.title}
            </h3>
          </div>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-body">
            {thought.summary}
          </p>
        </div>
      )}

      {thought.due_date && (
        <div className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-apple-red/[0.08] px-3 py-1 text-xs font-medium text-[#D70015]">
          <Calendar className="h-3.5 w-3.5" />
          {thought.due_date}
        </div>
      )}

      {thought.mermaid_or_chart_data && (
        <ChartRenderer viz={thought.mermaid_or_chart_data} />
      )}

      {/* Dopamine Cookies */}
      {cookies.length > 0 ? (
        <div className="mt-4 border-t border-black/[0.05] pt-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-tertiary">
              Dopamine Cookies
            </span>
            <span className="text-[11px] tabular-nums text-ink-tertiary">
              {cookies.filter((m) => m.done).length}/{cookies.length} earned
            </span>
          </div>
          <ul className="space-y-2">
            {cookies.map((mt) => {
              const cm = getCookieMeta(mt);
              const locked = mt.duration_min === 30 && !unlocked30 && !mt.done;
              return (
                <li
                  key={mt.id}
                  className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[12.5px] transition ${
                    locked ? "bg-subtle/40 opacity-75" : "bg-subtle/70 hover:bg-subtle"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => onToggleMicroTask(thought.id, mt.id)}
                      aria-label={locked ? "Locked 30m cookie" : mt.done ? "Mark incomplete" : "Complete cookie"}
                      className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition ${
                        locked
                          ? "border-black/10 bg-white text-ink-tertiary"
                          : mt.done
                            ? "border-apple-green bg-apple-green text-white"
                            : "border-black/20 bg-white hover:border-apple-blue"
                      }`}
                    >
                      {locked ? (
                        <Lock className="h-2.5 w-2.5" />
                      ) : mt.done ? (
                        <Check className="h-2.5 w-2.5" strokeWidth={3} />
                      ) : null}
                    </button>
                    <span
                      className={`truncate ${
                        mt.done ? "line-through text-ink-tertiary" : "text-ink-primary"
                      }`}
                    >
                      {mt.title}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                        cm.hpTier === "high"
                          ? "bg-apple-red/10 text-[#D70015]"
                          : cm.hpTier === "medium"
                            ? "bg-apple-orange/12 text-[#C93400]"
                            : "bg-apple-green/12 text-[#248A3D]"
                      }`}
                    >
                      +{cm.xp} XP
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium tabular-nums text-ink-secondary border border-black/[0.04]">
                      {mt.duration_min}m
                    </span>
                    {!mt.done && !locked && (
                      <button
                        type="button"
                        onClick={() => onStartSprint(thought, mt.id)}
                        title="Open in Focus Timer"
                        className="rounded-full p-1 text-ink-tertiary hover:bg-white hover:text-apple-blue transition"
                      >
                        <Play className="h-3 w-3 fill-current" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : thought.action_items && thought.action_items.length > 0 ? (
        <ul className="mt-4 space-y-2 border-t border-black/[0.05] pt-3.5">
          {thought.action_items.map((item, idx) => {
            const checked = thought.checked_items?.includes(idx) ?? false;
            return (
              <li key={idx} className="flex items-start gap-2.5 text-[13px] leading-snug text-ink-body">
                <button
                  type="button"
                  onClick={() => toggleCheck(idx)}
                  className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition ${
                    checked
                      ? "border-apple-blue bg-apple-blue text-white"
                      : "border-black/20 hover:border-apple-blue"
                  }`}
                >
                  {checked && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                </button>
                <span className={checked ? "line-through text-ink-tertiary" : ""}>{item}</span>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="mt-auto pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.05] pt-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onDownloadIcs(thought)}
              className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-black/[0.07] transition"
            >
              <Calendar className="h-3.5 w-3.5 text-apple-blue" strokeWidth={2} />
              Invite .ics
            </button>
            <button
              type="button"
              onClick={() => onExportMarkdown(thought)}
              className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-black/[0.07] transition"
            >
              <Download className="h-3.5 w-3.5 text-ink-secondary" strokeWidth={2} />
              .md
            </button>
            <button
              type="button"
              onClick={() => onPushGoogle(thought)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                thought.synced_google
                  ? "bg-apple-green/12 text-[#248A3D]"
                  : "bg-subtle text-ink-primary hover:bg-black/[0.07]"
              }`}
            >
              <CloudUpload
                className={`h-3.5 w-3.5 ${
                  thought.synced_google ? "text-[#248A3D]" : "text-ink-secondary"
                }`}
                strokeWidth={2}
              />
              {thought.synced_google ? "Synced" : "Google"}
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              title="Edit"
              className="rounded-full p-2 text-ink-tertiary hover:bg-subtle hover:text-ink-primary transition"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(thought.id)}
              title="Delete"
              className="rounded-full p-2 text-ink-tertiary hover:bg-apple-red/10 hover:text-apple-red transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
});
