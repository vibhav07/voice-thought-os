import test from "node:test";
import assert from "node:assert/strict";
import { parseRouterJson, deterministicMockRoute } from "../src/router.js";
import { serializeThoughtToMarkdown, buildMarkdownFilename } from "../src/markdown.js";
import { ThoughtRouteSchema } from "../src/schema.js";

test("parseRouterJson strips markdown fences and validates schema", () => {
  const raw = "```json\n" + JSON.stringify({
    intent: "idea",
    title: "Sunday Audio Digest",
    project_tag: "voice-os",
    summary: "Summarize captured voice notes into a 2-minute Sunday audio briefing.",
    action_items: ["Prototype prompt"],
    due_date: null,
    mermaid_or_chart_data: null,
    confidence: 0.92,
  }) + "\n```";

  const parsed = parseRouterJson(raw);
  assert.equal(parsed.intent, "idea");
  assert.equal(parsed.project_tag, "voice-os");
  assert.equal(parsed.confidence, 0.92);
});

test("parseRouterJson rejects invalid intent", () => {
  const bad = JSON.stringify({
    intent: "unknown_category",
    title: "Bad",
    project_tag: "test",
    summary: "Invalid intent",
    action_items: [],
    due_date: null,
    mermaid_or_chart_data: null,
    confidence: 0.5,
  });

  assert.throws(() => parseRouterJson(bad));
});

test("deterministicMockRoute classifies reminders with due date", () => {
  const result = deterministicMockRoute(
    "Remind me to send the Q1 roadmap deck to Sarah next Thursday at 3 PM"
  );
  ThoughtRouteSchema.parse(result);
  assert.equal(result.intent, "reminder");
  assert.match(String(result.due_date), /next Thursday/i);
  assert.ok(result.confidence >= 0.8);
});

test("deterministicMockRoute extracts bar chart data", () => {
  const result = deterministicMockRoute(
    "Plot a bar chart of our signup funnel: Impressions 420, Visits 185, Installs 94, Retained 38."
  );
  ThoughtRouteSchema.parse(result);
  assert.equal(result.intent, "chart");
  assert.equal(result.mermaid_or_chart_data?.type, "bar");
  assert.ok(result.mermaid_or_chart_data?.data.length >= 3);
});

test("deterministicMockRoute extracts mermaid flowchart", () => {
  const result = deterministicMockRoute(
    "Draw a workflow diagram for voice capture: Mic captures speech, Web Speech transcribes, Router classifies intent, Vault saves markdown."
  );
  ThoughtRouteSchema.parse(result);
  assert.equal(result.intent, "chart");
  assert.equal(result.mermaid_or_chart_data?.type, "mermaid");
  assert.match(result.mermaid_or_chart_data.mermaid, /flowchart LR/);
});

test("serializeThoughtToMarkdown emits YAML frontmatter, checkboxes, and mermaid block", () => {
  const thought = {
    id: "t-123",
    created_at: "2026-12-21T12:00:00.000Z",
    title: "Voice Routing Flow",
    intent: "chart",
    project_tag: "architecture",
    summary: "Confidence-gated routing pipeline.",
    action_items: ["Validate 0.75 threshold"],
    due_date: null,
    confidence: 0.95,
    mermaid_or_chart_data: {
      type: "mermaid",
      title: "Pipeline",
      mermaid: "flowchart LR\n  A[Mic] --> B[Router]",
    },
    raw_transcript: "Draw a workflow diagram for voice routing",
  };

  const md = serializeThoughtToMarkdown(thought);
  assert.match(md, /^---\nid: t-123/m);
  assert.match(md, /intent: chart/);
  assert.match(md, /- \[ \] Validate 0\.75 threshold/);
  assert.match(md, /```mermaid/);
  assert.equal(buildMarkdownFilename(thought), "2026-12-21-architecture-voice-routing-flow.md");
});

test("deterministicMockRoute classifies domain, auto-creates project, and generates 15/30m micro-tasks", () => {
  const visa = deterministicMockRoute(
    "I need to file for my US visa renewal — raise the request on the portal and gather passport docs",
    { existing_projects: ["US Visa Application", "Q1 Product Roadmap"] }
  );
  ThoughtRouteSchema.parse(visa);
  assert.equal(visa.domain, "personal");
  assert.equal(visa.project_name, "US Visa Application");
  assert.ok(visa.micro_tasks.length >= 2);
  assert.ok(visa.micro_tasks.every((t) => t.duration_min === 15 || t.duration_min === 30));

  const work = deterministicMockRoute(
    "Remind me to send the Q1 launch update to my work team tomorrow morning and schedule a review on Outlook"
  );
  ThoughtRouteSchema.parse(work);
  assert.equal(work.domain, "work");
  assert.ok(work.micro_tasks.length >= 1);
});
