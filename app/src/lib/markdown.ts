import type { RawTranscript, Thought } from "../types";

export function slugify(text: string): string {
  return (
    String(text || "thought")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "thought"
  );
}

function escapeYaml(value: unknown): string {
  const s = String(value ?? "").replace(/\r?\n/g, " ").trim();
  if (/[:#[\]{},&*!|>'"%@`]/.test(s) || s === "" || /^\s|\s$/.test(s)) {
    return JSON.stringify(s);
  }
  return s;
}

export function serializeThoughtToMarkdown(thought: Thought): string {
  const lines = [
    "---",
    `id: ${escapeYaml(thought.id)}`,
    `title: ${escapeYaml(thought.title)}`,
    `intent: ${escapeYaml(thought.intent)}`,
    `project_tag: ${escapeYaml(thought.project_tag)}`,
    `created_at: ${escapeYaml(thought.created_at)}`,
    `due_date: ${thought.due_date ? escapeYaml(thought.due_date) : "null"}`,
    `confidence: ${Number(thought.confidence ?? 0).toFixed(2)}`,
    ...(thought.source_url ? [`source_url: ${escapeYaml(thought.source_url)}`] : []),
    ...(thought.provider ? [`provider: ${escapeYaml(thought.provider)}`] : []),
    "---",
    "",
    `# ${thought.title}`,
    "",
    `**Intent:** \`${thought.intent}\` | **Project:** \`${thought.project_tag}\`${
      thought.due_date ? ` | **Due:** ${thought.due_date}` : ""
    }`,
    "",
    "## Summary",
    thought.summary,
    "",
  ];

  if (thought.action_items?.length > 0) {
    lines.push("## Action Items");
    thought.action_items.forEach((item, idx) => {
      const done = thought.checked_items?.includes(idx) ? "x" : " ";
      lines.push(`- [${done}] ${item}`);
    });
    lines.push("");
  }

  const viz = thought.mermaid_or_chart_data;
  if (viz?.type === "mermaid" && viz.mermaid) {
    lines.push(`## Diagram${viz.title ? `: ${viz.title}` : ""}`);
    lines.push("```mermaid");
    lines.push(viz.mermaid.trim());
    lines.push("```");
    lines.push("");
  } else if (viz?.type === "table" && viz.columns && viz.rows) {
    lines.push(`## Table${viz.title ? `: ${viz.title}` : ""}`);
    lines.push(`| ${viz.columns.join(" | ")} |`);
    lines.push(`| ${viz.columns.map(() => "---").join(" | ")} |`);
    for (const row of viz.rows) {
      lines.push(`| ${row.join(" | ")} |`);
    }
    lines.push("");
  } else if (viz?.data?.length) {
    lines.push(`## Structured Data (${viz.type})${viz.title ? `: ${viz.title}` : ""}`);
    lines.push("| Label | Value |");
    lines.push("| --- | --- |");
    for (const point of viz.data) {
      lines.push(`| ${point.label} | ${point.value} |`);
    }
    lines.push("");
  }

  if (thought.raw_transcript) {
    lines.push("## Raw Voice Transcript");
    lines.push(`> ${thought.raw_transcript.replace(/\r?\n/g, "\n> ")}`);
    lines.push("");
  }

  return lines.join("\n");
}

export function buildMarkdownFilename(thought: Thought): string {
  const datePart = (thought.created_at || new Date().toISOString()).slice(0, 10);
  return `${datePart}-${slugify(thought.project_tag)}-${slugify(thought.title)}.md`;
}

function downloadBlob(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function exportThoughtMarkdown(thought: Thought): Promise<string> {
  const filename = buildMarkdownFilename(thought);
  const markdown = serializeThoughtToMarkdown(thought);

  // Try File System Access API when available for direct local vault folder sync
  const win = window as Window & {
    showDirectoryPicker?: () => Promise<{
      getFileHandle: (name: string, opts: { create: boolean }) => Promise<{
        createWritable: () => Promise<{
          write: (data: string) => Promise<void>;
          close: () => Promise<void>;
        }>;
      }>;
    }>;
  };

  if (typeof win.showDirectoryPicker === "function") {
    try {
      const dirHandle = await win.showDirectoryPicker();
      const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(markdown);
      await writable.close();
      return `Saved ${filename} directly to local Markdown vault folder`;
    } catch {
      // User cancelled picker or sandbox blocked it -> fall back to download
    }
  }

  downloadBlob(markdown, filename);
  return `Downloaded ${filename}`;
}

export function exportAllThoughtsBundle(thoughts: Thought[]): string {
  const sections = thoughts.map((t) => serializeThoughtToMarkdown(t));
  const combined = sections.join("\n\n---\n\n");
  const filename = `voice-thought-os-vault-${new Date().toISOString().slice(0, 10)}.md`;
  downloadBlob(combined, filename);
  return `Exported ${thoughts.length} thoughts to ${filename}`;
}

export function exportRawTranscriptMarkdown(
  recording: RawTranscript,
  children: Thought[]
): string {
  const datePart = (recording.created_at || new Date().toISOString())
    .replace(/[:.]/g, "-")
    .slice(0, 16);
  const filename = `raw-transcript-${datePart}.md`;
  const lines = [
    "---",
    `id: ${escapeYaml(recording.id)}`,
    `type: raw_transcript`,
    `created_at: ${escapeYaml(recording.created_at)}`,
    `engine: ${escapeYaml(recording.engine)}`,
    `linked_ideas: ${children.length}`,
    "---",
    "",
    "# Raw Voice Transcript",
    "",
    `> ${recording.transcript.replace(/\r?\n/g, "\n> ")}`,
    "",
  ];
  if (children.length > 0) {
    lines.push("## Structured Ideas");
    for (const child of children) {
      const domainLabel = child.domain === "work" ? "Work" : "Personal";
      lines.push(
        `- **[${domainLabel}] ${child.title}** — *${child.project_name || child.project_tag}*${
          child.due_date ? ` (Due: ${child.due_date})` : ""
        }`
      );
    }
    lines.push("");
  }
  downloadBlob(lines.join("\n"), filename);
  return `Saved ${filename}`;
}
