import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar, Clock, X } from "lucide-react";
import type { Thought } from "../types";

interface ThoughtGraphProps {
  thoughts: Thought[];
  onDownloadIcs: (thought: Thought) => void;
  onStartSprint: (thought: Thought, taskId?: string) => void;
}

interface GraphNode {
  id: string;
  kind: "project" | "thought";
  label: string;
  domain: "work" | "personal";
  x: number;
  y: number;
  r: number;
  thought?: Thought;
  count?: number;
}

interface GraphEdge {
  from: string;
  to: string;
  kind: "belongs" | "tag";
  label?: string;
}

export function ThoughtGraph({
  thoughts,
  onDownloadIcs,
  onStartSprint,
}: ThoughtGraphProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { nodes, edges } = useMemo(() => {
    const projectMap = new Map<string, Thought[]>();
    for (const t of thoughts) {
      const pname = t.project_name || t.project_tag || "General Inbox";
      const list = projectMap.get(pname) || [];
      list.push(t);
      projectMap.set(pname, list);
    }

    const projects = Array.from(projectMap.entries());
    const cx = 480;
    const cy = 270;
    const orbitRx = 260;
    const orbitRy = 155;

    const gNodes: GraphNode[] = [];
    const gEdges: GraphEdge[] = [];

    projects.forEach(([pname, items], pIdx) => {
      const angle = (pIdx / Math.max(1, projects.length)) * Math.PI * 2 - Math.PI / 2;
      const px = cx + Math.cos(angle) * orbitRx;
      const py = cy + Math.sin(angle) * orbitRy;
      const workVotes = items.filter((i) => i.domain === "work").length;
      const domain: "work" | "personal" = workVotes >= items.length / 2 ? "work" : "personal";
      const pid = `proj-${pname}`;

      gNodes.push({
        id: pid,
        kind: "project",
        label: pname,
        domain,
        x: px,
        y: py,
        r: 22 + Math.min(items.length * 4, 14),
        count: items.length,
      });

      items.forEach((t, tIdx) => {
        const spread = items.length === 1 ? 0 : (tIdx / (items.length - 1) - 0.5) * 1.1;
        const tAngle = angle + spread;
        const dist = 78 + (tIdx % 2) * 18;
        const tx = Math.max(58, Math.min(902, px + Math.cos(tAngle) * dist));
        const ty = Math.max(52, Math.min(488, py + Math.sin(tAngle) * dist));
        gNodes.push({
          id: t.id,
          kind: "thought",
          label: t.title,
          domain: t.domain === "work" ? "work" : "personal",
          x: tx,
          y: ty,
          r: 10,
          thought: t,
        });
        gEdges.push({ from: pid, to: t.id, kind: "belongs" });
      });
    });

    // Subtle cross-links for shared tags across different projects
    for (let i = 0; i < thoughts.length; i++) {
      for (let j = i + 1; j < thoughts.length; j++) {
        const a = thoughts[i];
        const b = thoughts[j];
        if ((a.project_name || a.project_tag) === (b.project_name || b.project_tag)) continue;
        const shared = (a.related_tags || []).find((tag) =>
          (b.related_tags || []).includes(tag)
        );
        if (shared) {
          gEdges.push({ from: a.id, to: b.id, kind: "tag", label: shared });
        }
      }
    }

    return { nodes: gNodes, edges: gEdges };
  }, [thoughts]);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const selectedNode = selectedId ? nodeMap.get(selectedId) : null;

  const connectedIds = useMemo(() => {
    const set = new Set<string>();
    if (!selectedId) return set;
    set.add(selectedId);
    for (const e of edges) {
      if (e.from === selectedId) set.add(e.to);
      if (e.to === selectedId) set.add(e.from);
    }
    return set;
  }, [selectedId, edges]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="pt-8"
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold tracking-[-0.03em] text-ink-primary">
            Unified Life &amp; Work Graph
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            One connected web of auto-created projects and shared tags. Click any node to inspect connections.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-apple-blue" />
            Work
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-apple-purple" />
            Personal
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-px w-4 border-t border-dashed border-ink-tertiary" />
            Shared tag link
          </span>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] border border-black/[0.06] bg-white shadow-apple-md">
        <svg viewBox="0 0 960 540" className="h-auto w-full select-none">
          {/* Subtle architectural dot grid */}
          <defs>
            <pattern id="appleDots" width="28" height="28" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1" fill="rgba(0,0,0,0.06)" />
            </pattern>
          </defs>
          <rect width="960" height="540" fill="url(#appleDots)" />

          {/* Edges */}
          {edges.map((e, idx) => {
            const from = nodeMap.get(e.from);
            const to = nodeMap.get(e.to);
            if (!from || !to) return null;
            const highlighted =
              !selectedId || (connectedIds.has(e.from) && connectedIds.has(e.to));
            return (
              <line
                key={idx}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={
                  e.kind === "tag"
                    ? "#86868B"
                    : from.domain === "work"
                      ? "#0071E3"
                      : "#AF52DE"
                }
                strokeWidth={e.kind === "tag" ? 1.2 : 1.8}
                strokeDasharray={e.kind === "tag" ? "4 5" : undefined}
                opacity={highlighted ? (e.kind === "tag" ? 0.55 : 0.35) : 0.08}
              />
            );
          })}

          {/* Nodes */}
          {nodes.map((n) => {
            const isActive = !selectedId || connectedIds.has(n.id);
            const color = n.domain === "work" ? "#0071E3" : "#AF52DE";
            const fill = n.kind === "project" ? color : "#FFFFFF";
            return (
              <g
                key={n.id}
                onClick={() => setSelectedId(selectedId === n.id ? null : n.id)}
                className="cursor-pointer"
                style={{ opacity: isActive ? 1 : 0.22, transition: "opacity 0.2s ease" }}
              >
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={n.r}
                  fill={fill}
                  stroke={color}
                  strokeWidth={n.kind === "project" ? 3 : 2.2}
                />
                {n.kind === "project" && (
                  <>
                    <text
                      x={n.x}
                      y={n.y + 4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="#FFFFFF"
                    >
                      {n.count}
                    </text>
                    <text
                      x={n.x}
                      y={n.y + n.r + 14}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill="#1D1D1F"
                    >
                      {n.label}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </svg>

        {/* Inspector Popover */}
        <AnimatePresence>
          {selectedNode && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="absolute bottom-4 right-4 left-4 sm:left-auto sm:w-80 rounded-2xl border border-black/[0.08] bg-white/95 p-4 shadow-apple-lg backdrop-blur-xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                      selectedNode.domain === "work" ? "text-apple-blue" : "text-apple-purple"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        selectedNode.domain === "work" ? "bg-apple-blue" : "bg-apple-purple"
                      }`}
                    />
                    {selectedNode.domain === "work" ? "Work" : "Personal"} ·{" "}
                    {selectedNode.kind === "project" ? "Auto-Project" : "Thought"}
                  </span>
                  <h3 className="mt-1 text-sm font-semibold text-ink-primary">
                    {selectedNode.label}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="rounded-full p-1 text-ink-tertiary hover:bg-subtle hover:text-ink-primary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {selectedNode.thought && (
                <div className="mt-2 space-y-3">
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    {selectedNode.thought.summary}
                  </p>
                  {selectedNode.thought.related_tags?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNode.thought.related_tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-subtle px-2 py-0.5 text-[10px] font-medium text-ink-secondary"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onStartSprint(
                          selectedNode.thought!,
                          selectedNode.thought!.micro_tasks?.find((m) => !m.done)?.id
                        )
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-apple-blue px-3 py-1.5 text-xs font-medium text-white hover:bg-apple-blueHover"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      Start Sprint
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadIcs(selectedNode.thought!)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-subtle px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-black/[0.07]"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      .ics
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
