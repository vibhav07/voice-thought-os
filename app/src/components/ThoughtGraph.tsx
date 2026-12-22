import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar, Play, X, ZoomIn, ZoomOut, Link2, Mic } from "lucide-react";
import type { IntentType, Thought } from "../types";

interface ThoughtGraphProps {
  thoughts: Thought[];
  onDownloadIcs: (thought: Thought) => void;
  onStartSprint: (thought: Thought, taskId?: string) => void;
}

const CANVAS_W = 1080;
const CANVAS_H = 660;

const INTENT_DOT: Record<IntentType, string> = {
  idea: "#FF9500",
  reminder: "#FF3B30",
  note: "#5856D6",
  chart: "#0071E3",
  spec: "#AF52DE",
};

interface ProjectCluster {
  id: string;
  name: string;
  domain: "work" | "personal";
  items: Thought[];
  doneSprints: number;
  totalSprints: number;
  x: number;
  y: number;
}

interface ThoughtNode {
  id: string;
  thought: Thought;
  projectId: string;
  domain: "work" | "personal";
  x: number;
  y: number;
}

interface TagBridge {
  from: ThoughtNode;
  to: ThoughtNode;
  tag: string;
}

interface RecordingNode {
  id: string;
  transcript: string;
  thoughtIds: string[];
  x: number;
  y: number;
}

function shorten(text: string, max = 24): string {
  return text.length > max ? `${text.slice(0, max - 1).trim()}…` : text;
}

function curvePath(x1: number, y1: number, x2: number, y2: number, bend = 0.25): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const mx = (x1 + x2) / 2 - dy * bend * 0.28;
  const my = (y1 + y2) / 2 + dx * bend * 0.28;
  return `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
}

export function ThoughtGraph({
  thoughts,
  onDownloadIcs,
  onStartSprint,
}: ThoughtGraphProps) {
  const [domainFilter, setDomainFilter] = useState<"all" | "work" | "personal">("all");
  const [showBridges, setShowBridges] = useState(true);
  const [showRecordings, setShowRecordings] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const visibleThoughts = useMemo(() => {
    if (domainFilter === "all") return thoughts;
    return thoughts.filter((t) =>
      domainFilter === "work" ? t.domain === "work" : t.domain !== "work"
    );
  }, [thoughts, domainFilter]);

  const { clusters, thoughtNodes, bridges, recordingNodes } = useMemo(() => {
    const map = new Map<string, Thought[]>();
    for (const t of visibleThoughts) {
      const name = t.project_name || t.project_tag || "General Inbox";
      const list = map.get(name) || [];
      list.push(t);
      map.set(name, list);
    }

    const entries = Array.from(map.entries());
    const cList: ProjectCluster[] = [];
    const tList: ThoughtNode[] = [];

    // Reserve a crisp top strip for multi-item Raw Transcript origin nodes when shown
    const topPad = showRecordings ? 72 : 0;
    const availH = CANVAS_H - topPad;

    // Clean, collision-free structured grid layout for project clusters
    const cols = entries.length <= 2 ? entries.length : entries.length <= 4 ? 2 : 3;
    const rows = Math.max(1, Math.ceil(entries.length / Math.max(1, cols)));
    const cellW = CANVAS_W / Math.max(1, cols);
    const cellH = availH / rows;

    entries.forEach(([name, items], idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const px = cellW * col + cellW / 2;
      const py = topPad + cellH * row + cellH / 2 - (items.length > 1 ? 18 : 10);

      const workVotes = items.filter((i) => i.domain === "work").length;
      const domain: "work" | "personal" = workVotes >= items.length / 2 ? "work" : "personal";
      const allSprints = items.flatMap((i) => i.micro_tasks || []);
      const doneSprints = allSprints.filter((m) => m.done).length;
      const pid = `proj-${name}`;

      cList.push({
        id: pid,
        name,
        domain,
        items,
        doneSprints,
        totalSprints: allSprints.length,
        x: px,
        y: py,
      });

      // Place readable thought pill chips neatly below/around each project hub
      items.forEach((t, tIdx) => {
        let tx = px;
        let ty = py + 88;
        if (items.length === 2) {
          tx = px + (tIdx === 0 ? -92 : 92);
          ty = py + 92;
        } else if (items.length === 3) {
          const offsets = [
            [-98, 86],
            [98, 86],
            [0, 134],
          ];
          tx = px + offsets[tIdx][0];
          ty = py + offsets[tIdx][1];
        } else if (items.length >= 4) {
          const spreadAngle = (tIdx / items.length) * Math.PI * 1.15 - Math.PI * 0.08;
          tx = px + Math.cos(spreadAngle) * 118;
          ty = py + 44 + Math.sin(spreadAngle) * 82;
        }

        tList.push({
          id: t.id,
          thought: t,
          projectId: pid,
          domain: t.domain === "work" ? "work" : "personal",
          x: Math.max(96, Math.min(CANVAS_W - 96, tx)),
          y: Math.max(54, Math.min(CANVAS_H - 42, ty)),
        });
      });
    });

    // Cross-project tag bridges (limit duplicates per tag for clean visual signal)
    const bList: TagBridge[] = [];
    const seenTags = new Set<string>();
    for (let i = 0; i < tList.length; i++) {
      for (let j = i + 1; j < tList.length; j++) {
        const a = tList[i];
        const b = tList[j];
        if (a.projectId === b.projectId) continue;
        const shared = (a.thought.related_tags || []).find((tag) =>
          (b.thought.related_tags || []).includes(tag)
        );
        if (shared && !seenTags.has(`${shared}-${a.projectId}-${b.projectId}`)) {
          seenTags.add(`${shared}-${a.projectId}-${b.projectId}`);
          bList.push({ from: a, to: b, tag: shared });
        }
      }
    }

    // Build Raw Transcript origin nodes for multi-item splits (and any explicitly linked recording)
    const recMap = new Map<string, { transcript: string; thoughtIds: string[] }>();
    for (const tn of tList) {
      const rid = tn.thought.recording_id;
      if (!rid) continue;
      const entry = recMap.get(rid) || {
        transcript: tn.thought.recording_transcript || tn.thought.raw_transcript || tn.thought.title,
        thoughtIds: [],
      };
      entry.thoughtIds.push(tn.id);
      recMap.set(rid, entry);
    }
    const recEntries = Array.from(recMap.entries())
      .filter(([, v]) => v.thoughtIds.length >= 2)
      .slice(0, 5);
    const rList: RecordingNode[] = recEntries.map(([rid, v], idx) => {
      const step = CANVAS_W / (recEntries.length + 1);
      return {
        id: `recnode-${rid}`,
        transcript: v.transcript,
        thoughtIds: v.thoughtIds,
        x: step * (idx + 1),
        y: 38,
      };
    });

    return {
      clusters: cList,
      thoughtNodes: tList,
      bridges: bList.slice(0, 8),
      recordingNodes: rList,
    };
  }, [visibleThoughts, showRecordings]);

  const activeId = hoveredId || selectedId;

  const connected = useMemo(() => {
    const set = new Set<string>();
    if (!activeId) return set;
    set.add(activeId);
    for (const tn of thoughtNodes) {
      if (tn.id === activeId) set.add(tn.projectId);
      if (tn.projectId === activeId) set.add(tn.id);
    }
    for (const br of bridges) {
      if (br.from.id === activeId) set.add(br.to.id);
      if (br.to.id === activeId) set.add(br.from.id);
    }
    for (const rn of recordingNodes) {
      if (rn.id === activeId) {
        rn.thoughtIds.forEach((tid) => set.add(tid));
      } else if (rn.thoughtIds.includes(activeId)) {
        set.add(rn.id);
      }
    }
    return set;
  }, [activeId, thoughtNodes, bridges, recordingNodes]);

  const selectedCluster = clusters.find((c) => c.id === selectedId) || null;
  const selectedThought = thoughtNodes.find((t) => t.id === selectedId) || null;
  const selectedRecording = recordingNodes.find((r) => r.id === selectedId) || null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="pt-5"
    >
      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-0.5 rounded-full bg-subtle p-1">
            {(["all", "work", "personal"] as const).map((d) => {
              const active = domainFilter === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDomainFilter(d);
                    setSelectedId(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-medium capitalize transition ${
                    active ? "bg-white text-ink-primary shadow-sm" : "text-ink-secondary"
                  }`}
                >
                  {d !== "all" && (
                    <span
                      className={`h-2 w-2 rounded-full ${
                        d === "work" ? "bg-apple-blue" : "bg-apple-purple"
                      }`}
                    />
                  )}
                  {d}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowBridges((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              showBridges
                ? "bg-ink-primary text-white"
                : "bg-subtle text-ink-secondary hover:text-ink-primary"
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            Connections ({bridges.length})
          </button>

          <button
            type="button"
            data-testid="graph-toggle-raw"
            onClick={() => setShowRecordings((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              showRecordings
                ? "bg-apple-blue text-white"
                : "bg-subtle text-ink-secondary hover:text-ink-primary"
            }`}
          >
            <Mic className="h-3.5 w-3.5" />
            Raw ({recordingNodes.length})
          </button>
        </div>

        <div className="hidden items-center gap-1 rounded-full bg-subtle p-1 sm:inline-flex">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.1).toFixed(2))))}
            className="rounded-full p-1 text-ink-secondary hover:bg-white hover:text-ink-primary transition"
            aria-label="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[44px] text-center text-[11px] font-medium tabular-nums text-ink-secondary">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
            className="rounded-full p-1 text-ink-secondary hover:bg-white hover:text-ink-primary transition"
            aria-label="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Graph Surface */}
      <div className="relative overflow-hidden rounded-[28px] border border-black/[0.06] bg-white shadow-apple-md">
        <div className="overflow-x-auto">
          <div
            className="relative mx-auto transition-transform duration-200 origin-top"
            style={{
              width: "100%",
              minWidth: "720px",
              aspectRatio: `${CANVAS_W} / ${CANVAS_H}`,
              transform: `scale(${zoom})`,
              backgroundImage: "radial-gradient(rgba(0,0,0,0.055) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          >
            {/* Curved Bézier Edges SVG Layer */}
            <svg
              viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {/* Cross-project shared tag bridges */}
              {showBridges &&
                bridges.map((br, i) => {
                  const hi =
                    !activeId ||
                    connected.has(br.from.id) ||
                    connected.has(br.to.id);
                  return (
                    <g key={`br-${i}`}>
                      <path
                        d={curvePath(br.from.x, br.from.y, br.to.x, br.to.y, i % 2 === 0 ? 0.4 : -0.4)}
                        fill="none"
                        stroke="#86868B"
                        strokeWidth={activeId && hi ? 1.8 : 1.15}
                        strokeDasharray="4 6"
                        opacity={activeId ? (hi ? 0.72 : 0.08) : 0.36}
                      />
                    </g>
                  );
                })}

              {/* Raw Transcript → Split Thought dashed origin links */}
              {showRecordings &&
                recordingNodes.map((rn) =>
                  rn.thoughtIds.map((tid) => {
                    const target = thoughtNodes.find((t) => t.id === tid);
                    if (!target) return null;
                    const hi = !activeId || connected.has(rn.id) || connected.has(tid);
                    return (
                      <path
                        key={`rec-edge-${rn.id}-${tid}`}
                        d={curvePath(rn.x, rn.y + 16, target.x, target.y - 12, 0.14)}
                        fill="none"
                        stroke="#8E8E93"
                        strokeWidth={activeId && hi ? 1.8 : 1.2}
                        strokeDasharray="4 4"
                        opacity={activeId ? (hi ? 0.72 : 0.08) : 0.42}
                      />
                    );
                  })
                )}

              {/* Project → Thought connectors */}
              {thoughtNodes.map((tn) => {
                const parent = clusters.find((c) => c.id === tn.projectId);
                if (!parent) return null;
                const hi = !activeId || (connected.has(tn.id) && connected.has(parent.id));
                const color = tn.domain === "work" ? "#0071E3" : "#AF52DE";
                return (
                  <path
                    key={`edge-${tn.id}`}
                    d={curvePath(parent.x, parent.y + 18, tn.x, tn.y - 10, 0)}
                    fill="none"
                    stroke={color}
                    strokeWidth={hi && activeId ? 2.6 : 1.9}
                    opacity={hi ? (activeId ? 0.75 : 0.34) : 0.08}
                  />
                );
              })}
            </svg>

            {/* Raw Transcript Origin Nodes */}
            {showRecordings &&
              recordingNodes.map((rn) => {
                const isSelected = selectedId === rn.id;
                const isActive = isSelected || hoveredId === rn.id;
                const dimmed = activeId && !connected.has(rn.id);
                return (
                  <button
                    key={rn.id}
                    type="button"
                    data-testid="graph-raw-node"
                    onMouseEnter={() => setHoveredId(rn.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => setSelectedId(isSelected ? null : rn.id)}
                    style={{
                      left: `${(rn.x / CANVAS_W) * 100}%`,
                      top: `${(rn.y / CANVAS_H) * 100}%`,
                      transform: "translate(-50%, -50%)",
                      opacity: dimmed ? 0.25 : 1,
                    }}
                    className={`absolute z-10 inline-flex max-w-[210px] items-center gap-1.5 rounded-full border bg-white/95 px-3 py-1.5 text-left text-[11px] font-medium text-ink-primary shadow-sm backdrop-blur transition ${
                      isActive
                        ? "border-apple-blue ring-2 ring-apple-blue/20"
                        : "border-black/[0.08] hover:border-black/20"
                    }`}
                  >
                    <Mic className="h-3 w-3 shrink-0 text-apple-blue" />
                    <span className="truncate">{shorten(rn.transcript, 22)}</span>
                    <span className="shrink-0 rounded-full bg-subtle px-1.5 py-0.5 text-[9px] font-semibold text-ink-tertiary">
                      {rn.thoughtIds.length}
                    </span>
                  </button>
                );
              })}

            {/* Project Hub Pill Cards */}
            {clusters.map((cluster) => {
              const isWork = cluster.domain === "work";
              const hi = !activeId || connected.has(cluster.id);
              const pct =
                cluster.totalSprints > 0
                  ? cluster.doneSprints / cluster.totalSprints
                  : 0;
              const ringCirc = 2 * Math.PI * 12;

              return (
                <div
                  key={cluster.id}
                  style={{
                    left: `${(cluster.x / CANVAS_W) * 100}%`,
                    top: `${(cluster.y / CANVAS_H) * 100}%`,
                    transform: "translate(-50%, -50%)",
                    opacity: hi ? 1 : 0.25,
                  }}
                  className="absolute transition-opacity"
                >
                  <motion.button
                    type="button"
                    onClick={() =>
                      setSelectedId(selectedId === cluster.id ? null : cluster.id)
                    }
                    onMouseEnter={() => setHoveredId(cluster.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.97 }}
                    className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left shadow-[0_8px_24px_-6px_rgba(0,0,0,0.1)] ${
                      selectedId === cluster.id
                        ? isWork
                          ? "border-apple-blue bg-apple-blue text-white"
                          : "border-apple-purple bg-apple-purple text-white"
                        : "border-black/[0.08] bg-white text-ink-primary hover:border-black/20"
                    }`}
                  >
                    {/* Mini sprint progress ring */}
                    <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0">
                      <circle
                        cx="16"
                        cy="16"
                        r="12"
                        fill="none"
                        stroke={
                          selectedId === cluster.id
                            ? "rgba(255,255,255,0.28)"
                            : isWork
                              ? "rgba(0,113,227,0.15)"
                              : "rgba(175,82,222,0.16)"
                        }
                        strokeWidth="3.2"
                      />
                      <circle
                        cx="16"
                        cy="16"
                        r="12"
                        fill="none"
                        stroke={
                          selectedId === cluster.id
                            ? "#FFFFFF"
                            : isWork
                              ? "#0071E3"
                              : "#AF52DE"
                        }
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeDasharray={ringCirc}
                        strokeDashoffset={ringCirc * (1 - Math.max(0.1, pct))}
                        transform="rotate(-90 16 16)"
                      />
                      <text
                        x="16"
                        y="20"
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill={selectedId === cluster.id ? "#FFFFFF" : "#1D1D1F"}
                      >
                        {cluster.items.length}
                      </text>
                    </svg>

                    <div className="leading-tight">
                      <div className="whitespace-nowrap text-[12.5px] font-semibold tracking-[-0.01em]">
                        {shorten(cluster.name, 22)}
                      </div>
                      <div
                        className={`text-[10px] font-medium ${
                          selectedId === cluster.id ? "text-white/80" : "text-ink-tertiary"
                        }`}
                      >
                        {isWork ? "Work" : "Personal"} · {cluster.doneSprints}/{cluster.totalSprints} cookies
                      </div>
                    </div>
                  </motion.button>
                </div>
              );
            })}

            {/* Readable Thought Satellite Pills */}
            {thoughtNodes.map((tn) => {
              const hi = !activeId || connected.has(tn.id);
              const isSelected = selectedId === tn.id;
              return (
                <div
                  key={tn.id}
                  style={{
                    left: `${(tn.x / CANVAS_W) * 100}%`,
                    top: `${(tn.y / CANVAS_H) * 100}%`,
                    transform: "translate(-50%, -50%)",
                    opacity: hi ? 1 : 0.22,
                  }}
                  className="absolute transition-opacity"
                >
                  <motion.button
                    type="button"
                    onClick={() => setSelectedId(isSelected ? null : tn.id)}
                    onMouseEnter={() => setHoveredId(tn.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.96 }}
                    className={`inline-flex max-w-[172px] items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium shadow-sm ${
                      isSelected
                        ? "border-ink-primary bg-ink-primary text-white"
                        : "border-black/[0.08] bg-white/95 text-ink-primary hover:bg-subtle"
                    }`}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: INTENT_DOT[tn.thought.intent] || "#0071E3" }}
                    />
                    <span className="truncate">{shorten(tn.thought.title, 21)}</span>
                  </motion.button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Rich Inspector Card */}
        <AnimatePresence>
          {(selectedCluster || selectedThought || selectedRecording) && (
            <motion.div
              data-testid="graph-inspector"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="absolute bottom-4 left-4 right-4 z-20 rounded-2xl border border-black/[0.08] bg-white/95 p-4 shadow-apple-lg backdrop-blur-xl sm:left-auto sm:w-[340px]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  {selectedThought ? (
                    <>
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                          selectedThought.domain === "work"
                            ? "text-apple-blue"
                            : "text-apple-purple"
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            selectedThought.domain === "work"
                              ? "bg-apple-blue"
                              : "bg-apple-purple"
                          }`}
                        />
                        {selectedThought.domain === "work" ? "Work" : "Personal"} ·{" "}
                        {selectedThought.thought.project_name}
                      </span>
                      <h3 className="mt-1 text-sm font-semibold text-ink-primary">
                        {selectedThought.thought.title}
                      </h3>
                    </>
                  ) : selectedRecording ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-apple-blue">
                        <Mic className="h-3 w-3" />
                        Raw Transcript · {selectedRecording.thoughtIds.length} split ideas
                      </span>
                      <p className="mt-1.5 max-h-24 overflow-y-auto text-xs font-medium leading-relaxed text-ink-primary">
                        “{selectedRecording.transcript}”
                      </p>
                      <ul className="mt-2.5 max-h-36 space-y-1 overflow-y-auto border-t border-black/[0.06] pt-2">
                        {selectedRecording.thoughtIds.map((tid) => {
                          const node = thoughtNodes.find((n) => n.id === tid);
                          if (!node) return null;
                          return (
                            <li key={tid}>
                              <button
                                type="button"
                                onClick={() => setSelectedId(tid)}
                                className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs text-ink-primary hover:bg-subtle"
                              >
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{
                                    backgroundColor:
                                      node.domain === "work" ? "#0071E3" : "#AF52DE",
                                  }}
                                />
                                <span className="truncate">{node.thought.title}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  ) : selectedCluster ? (
                    <>
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                          selectedCluster.domain === "work"
                            ? "text-apple-blue"
                            : "text-apple-purple"
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            selectedCluster.domain === "work"
                              ? "bg-apple-blue"
                              : "bg-apple-purple"
                          }`}
                        />
                        {selectedCluster.domain === "work" ? "Work" : "Personal"} · Project Hub
                      </span>
                      <h3 className="mt-1 text-sm font-semibold text-ink-primary">
                        {selectedCluster.name}
                      </h3>
                    </>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="rounded-full p-1 text-ink-tertiary hover:bg-subtle hover:text-ink-primary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {selectedThought && (
                <div className="mt-2.5 space-y-3">
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    {selectedThought.thought.summary}
                  </p>
                  {selectedThought.thought.recording_transcript &&
                    selectedThought.thought.recording_transcript.toLowerCase() !==
                      selectedThought.thought.title.toLowerCase() && (
                      <div className="rounded-xl bg-subtle/80 px-3 py-2 text-[11px] text-ink-secondary">
                        <span className="mb-0.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">
                          <Mic className="h-2.5 w-2.5 text-apple-blue" />
                          From raw transcript
                        </span>
                        <span className="line-clamp-2">
                          “{selectedThought.thought.recording_transcript}”
                        </span>
                      </div>
                    )}
                  {selectedThought.thought.related_tags?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedThought.thought.related_tags.map((tag) => (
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
                          selectedThought.thought,
                          selectedThought.thought.micro_tasks?.find((m) => !m.done)?.id
                        )
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-apple-blue px-3 py-1.5 text-xs font-medium text-white hover:bg-apple-blueHover"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      Start Cookie
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadIcs(selectedThought.thought)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-subtle px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-black/[0.07]"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      .ics
                    </button>
                  </div>
                </div>
              )}

              {selectedCluster && (
                <div className="mt-2.5 space-y-2">
                  <p className="text-xs text-ink-secondary">
                    {selectedCluster.items.length} connected thoughts ·{" "}
                    {selectedCluster.doneSprints}/{selectedCluster.totalSprints} cookies earned
                  </p>
                  <ul className="space-y-1">
                    {selectedCluster.items.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(item.id)}
                          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-ink-primary hover:bg-subtle"
                        >
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: INTENT_DOT[item.intent] || "#0071E3" }}
                          />
                          <span className="truncate">{item.title}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
