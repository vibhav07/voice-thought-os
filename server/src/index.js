import "dotenv/config";
import express from "express";
import cors from "cors";
import { RouteRequestSchema } from "./schema.js";
import { routeThought } from "./router.js";
import { DEMO_SAMPLES, SIMULATE_VOICE_TRANSCRIPTS } from "./demoSamples.js";
import { serializeThoughtToMarkdown, buildMarkdownFilename } from "./markdown.js";
import { syncToGoogleWorkspace } from "./connectors/googleWorkspace.js";

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req, res) => {
  const demoMode = process.env.DEMO_MODE !== "false" || !process.env.GEMINI_API_KEY;
  res.json({
    ok: true,
    service: "voice-thought-os-server",
    demo_mode: demoMode,
    providers: {
      gemini_configured: Boolean(process.env.GEMINI_API_KEY),
      ollama_url: process.env.OLLAMA_URL || "http://localhost:11434",
      google_webhook_configured: Boolean(process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL),
    },
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/demo/samples", (_req, res) => {
  res.json({
    samples: DEMO_SAMPLES,
    simulate_transcripts: SIMULATE_VOICE_TRANSCRIPTS,
  });
});

app.post("/api/route", async (req, res) => {
  const parsed = RouteRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid request payload",
      details: parsed.error.flatten(),
    });
  }

  try {
    const result = await routeThought(parsed.data.transcript, {
      demoMode: parsed.data.demoMode,
      provider: parsed.data.provider,
      source_url: parsed.data.source_url,
      source_title: parsed.data.source_title,
      user_profile: parsed.data.user_profile,
      existing_projects: parsed.data.existing_projects,
    });
    return res.json(result);
  } catch (err) {
    return res.status(500).json({
      error: "Routing failed",
      message: err instanceof Error ? err.message : String(err),
    });
  }
});

app.post("/api/export/markdown", (req, res) => {
  const thought = req.body?.thought;
  if (!thought || !thought.title || !thought.intent) {
    return res.status(400).json({ error: "thought object with title and intent is required" });
  }
  const markdown = serializeThoughtToMarkdown(thought);
  const filename = buildMarkdownFilename(thought);
  return res.json({ filename, markdown });
});

app.post("/api/sync/google", async (req, res) => {
  const thought = req.body?.thought;
  if (!thought || !thought.title) {
    return res.status(400).json({ error: "thought object is required" });
  }
  try {
    const result = await syncToGoogleWorkspace(thought, {
      demoMode: req.body?.demoMode,
      webhookUrl: req.body?.webhookUrl,
    });
    return res.json(result);
  } catch (err) {
    return res.status(502).json({
      error: "Google Workspace sync failed",
      message: err instanceof Error ? err.message : String(err),
    });
  }
});

app.get("/api/sync/google/callback", (_req, res) => {
  res.json({
    status: "oauth_stub",
    message: "Google OAuth 2.0 callback stub for v2 two-way Workspace sync. Use GOOGLE_APPS_SCRIPT_WEBHOOK_URL for zero-cost v1 sync.",
  });
});

app.listen(PORT, () => {
  console.log(`voice-thought-os server listening on http://localhost:${PORT}`);
});
