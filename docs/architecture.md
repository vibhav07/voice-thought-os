# Architecture — `voice-thought-os`

`voice-thought-os` is engineered around a **zero-cost, privacy-first capture loop** that turns messy spoken thoughts into structured, actionable Markdown and optional Google Workspace items.

## High-Level Data Flow

```mermaid
flowchart LR
  subgraph Capture["Capture Surfaces"]
    PWA["Mobile-First PWA\n(Web Speech API / Text / Audio)"]
    EXT["Chrome Extension (MV3)\n(Active Tab URL + Voice)"]
  end

  subgraph Proxy["Node.js / Express Router (:3001)"]
    ROUTE["POST /api/route\n(Zod Strict Schema)"]
    DEMO["Deterministic Demo Router\n(DEMO_MODE=true)"]
    GEM["Gemini 2.0 Flash\n(Free Tier JSON Mode)"]
    OLL["Local Ollama Fallback\n(llama3.2, 100% Offline)"]
  end

  subgraph Storage["Storage & Sync Destinations"]
    IDB["IndexedDB (Dexie.js)"]
    MD["Local Markdown Vault\n(File System Access API / .md)"]
    GWS["Google Workspace Adapter\n(Apps Script Webhook / OAuth v2 Stub)"]
  end

  PWA --> ROUTE
  EXT --> ROUTE
  EXT -.->|"Offline fallback"| MD
  ROUTE --> DEMO
  ROUTE --> GEM
  GEM -.->|"Fallback on error/offline"| OLL
  OLL -.->|"Fallback"| DEMO
  DEMO --> IDB
  GEM --> IDB
  OLL --> IDB
  IDB --> MD
  IDB --> GWS
```

## Key Design Decisions & Trade-Offs

| Decision | Chosen Approach | Trade-Off / Mitigation |
| --- | --- | --- |
| Speech-to-Text | Browser Web Speech API | Free and instant; browser-dependent. Mitigated with text-input fallback, audio upload stub, and Demo Mode simulator. |
| Structured LLM Output | Strict Zod schema + `responseMimeType: "application/json"` | Guarantees downstream UI/Markdown never crashes on malformed JSON. Markdown code-fence stripping protects Ollama/local outputs. |
| Confidence Gating | `confidence >= 0.75` threshold | Low-confidence or multi-intent utterances surface a visual **Review** badge instead of silently misfiling. |
| Primary Vault | IndexedDB + YAML frontmatter `.md` | Zero database hosting cost, Obsidian-compatible, private by default. |
| Google Workspace Sync | Apps Script webhook (v1) + OAuth stub (v2) | Eliminates Google Cloud billing/consent-screen friction for individual users while keeping an upgrade path to full two-way OAuth. |

## API Contract

- `GET /api/health` — Returns server status, `demo_mode`, and configured provider flags.
- `GET /api/demo/samples` — Returns the 8 pre-seeded demo thoughts and simulation transcripts.
- `POST /api/route` — Accepts `{ transcript, demoMode?, provider?, source_url?, source_title? }` and returns validated structured JSON with `latency_ms` and `fallback_used`.
- `POST /api/export/markdown` — Converts a thought object into YAML-frontmatter Markdown and returns `{ filename, markdown }`.
- `POST /api/sync/google` — Dispatches a thought to Google Docs (ideas/notes/specs/charts) or Google Tasks/Calendar (reminders) via Apps Script webhook or simulated Demo Mode.
