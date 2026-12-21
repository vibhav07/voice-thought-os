export function slugify(text) {
  return String(text || "thought")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "thought";
}

function escapeYaml(value) {
  const s = String(value ?? "").replace(/\r?\n/g, " ").trim();
  if (/[:#\[\]{},&*!|>'"%@`]/.test(s) || s === "" || /^\s|\s$/.test(s)) {
    return JSON.stringify(s);
  }
  return s;
}

export function serializeThoughtToMarkdown(thought) {
  const id = thought.id || `thought-${Date.now()}`;
  const createdAt = thought.created_at || new Date().toISOString();
  const lines = [
    "---",
    `id: ${escapeYaml(id)}`,
    `title: ${escapeYaml(thought.title)}`,
    `intent: ${escapeYaml(thought.intent)}`,
    `project_tag: ${escapeYaml(thought.project_tag)}`,
    `created_at: ${escapeYaml(createdAt)}`,
    `due_date: ${thought.due_date ? escapeYaml(thought.due_date) : "null"}`,
    `confidence: ${Number(thought.confidence ?? 0).toFixed(2)}`,
    ...(thought.source_url ? [`source_url: ${escapeYaml(thought.source_url)}`] : []),
    ...(thought.provider ? [`provider: ${escapeYaml(thought.provider)}`] : []),
    "---",
    "",
    `# ${thought.title}`,
    "",
    `**Intent:** \`${thought.intent}\` | **Project:** \`${thought.project_tag}\`${thought.due_date ? ` | **Due:** ${thought.due_date}` : ""}`,
    "",
    "## Summary",
    thought.summary,
    "",
  ];

  if (Array.isArray(thought.action_items) && thought.action_items.length > 0) {
    lines.push("## Action Items");
    for (const item of thought.action_items) {
      lines.push(`- [ ] ${item}`);
    }
    lines.push("");
  }

  const viz = thought.mermaid_or_chart_data;
  if (viz && viz.type === "mermaid" && viz.mermaid) {
    lines.push(`## Diagram${viz.title ? `: ${viz.title}` : ""}`);
    lines.push("```mermaid");
    lines.push(viz.mermaid.trim());
    lines.push("```");
    lines.push("");
  } else if (viz && viz.type === "table" && Array.isArray(viz.columns) && Array.isArray(viz.rows)) {
    lines.push(`## Table${viz.title ? `: ${viz.title}` : ""}`);
    lines.push(`| ${viz.columns.join(" | ")} |`);
    lines.push(`| ${viz.columns.map(() => "---").join(" | ")} |`);
    for (const row of viz.rows) {
      lines.push(`| ${row.join(" | ")} |`);
    }
    lines.push("");
  } else if (viz && Array.isArray(viz.data) && viz.data.length > 0) {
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

export function buildMarkdownFilename(thought) {
  const datePart = (thought.created_at || new Date().toISOString()).slice(0, 10);
  return `${datePart}-${slugify(thought.project_tag)}-${slugify(thought.title)}.md`;
}
