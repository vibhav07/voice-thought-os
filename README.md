# voice-thought-os

**Voice-First Idea & Thought OS** — Zero-friction voice capture, strict JSON intent routing, auto-rendered charts/diagrams, local-first Markdown vault, and optional Google Workspace sync on a **$0 stack**.

[![Stack: $0](https://img.shields.io/badge/Stack-%240%20Free%20Tier-FACC15?style=flat-square&labelColor=0B0D10)](#zero-cost-stack)
[![Eval Accuracy](https://img.shields.io/badge/Intent%20Accuracy-96.0%25%20(24%2F25)-34D399?style=flat-square&labelColor=0B0D10)](./evals/eval_report.md)
[![Schema Validity](https://img.shields.io/badge/JSON%20Schema%20Validity-100.0%25-38BDF8?style=flat-square&labelColor=0B0D10)](./evals/eval_report.md)
[![Chrome Extension](https://img.shields.io/badge/Chrome%20Extension-Manifest%20V3-F8FAFC?style=flat-square&labelColor=0B0D10)](./extension)

---

## Live Preview

| Structured Thought Inbox (`DEMO_MODE=true`) | Auto-Rendered Charts & Mermaid Flows |
| :---: | :---: |
| ![Thought Inbox Dashboard](docs/screenshots/01-inbox-dashboard.png) | ![Charts & Mermaid Rendering](docs/screenshots/02-chart-rendering.png) |

![Capture & Export Flow](docs/screenshots/03-capture-and-export.png)

> **Executive Pitch Deck:** Download [`docs/pitch-deck.pptx`](docs/pitch-deck.pptx) (8 slides, generated programmatically via `scripts/generate_deck.py`).

---

## Quickstart (2 Commands)

No API key required — `DEMO_MODE=true` is enabled out of the box with 8 realistic pre-seeded captures and a 1-click **Simulate Voice Input** button.

```bash
# 1. Start the LLM Router API proxy (:3001)
npm --prefix server install && npm --prefix server start

# 2. Start the React + Vite PWA (:5173) in a second terminal
npm --prefix app install && npm --prefix app run dev
```

Open **http://localhost:5173** and click **Simulate Voice Input** (or tap the mic button).

### Optional: Docker Compose
```bash
docker compose up --build
```

### Optional: Enable Live Gemini Flash or Offline Ollama
Copy `.env.example` to `.env`, set `DEMO_MODE=false`, and configure either:
- `GEMINI_API_KEY=...` (free tier via Google AI Studio — `gemini-2.0-flash` JSON mode)
- `OLLAMA_URL=http://localhost:11434` and `OLLAMA_MODEL=llama3.2` (100% offline local fallback)
- `GOOGLE_APPS_SCRIPT_WEBHOOK_URL=...` (zero-cost push to Google Docs / Tasks / Calendar)

---

## Architecture

```mermaid
flowchart LR
  subgraph Capture["Capture Surfaces"]
    PWA["Mobile-First PWA\n(Web Speech / Text / Audio)"]
    EXT["Chrome Extension (MV3)\n(Active Tab URL + Voice)"]
  end

  subgraph Server["Express Router Proxy (:3001)"]
    API["POST /api/route\n(Zod Schema Guard)"]
    DEMO["Demo Mode Router\n(Deterministic)"]
    GEM["Gemini 2.0 Flash\n(Free Tier JSON Mode)"]
    OLL["Local Ollama\n(Offline Fallback)"]
  end

  subgraph Dest["Local Vault & Workspace Sync"]
    IDB["IndexedDB (Dexie.js)"]
    MD["Local Markdown Vault\n(YAML Frontmatter .md)"]
    GWS["Google Workspace\n(Apps Script / OAuth v2 Stub)"]
  end

  PWA --> API
  EXT --> API
  API --> DEMO
  API --> GEM
  GEM -.-> OLL
  OLL -.-> DEMO
  DEMO --> IDB
  GEM --> IDB
  OLL --> IDB
  IDB --> MD
  IDB --> GWS
```

See [`docs/architecture.md`](docs/architecture.md) for trade-offs, confidence-gating design (`0.75` threshold), and API contracts.

---

## AI Evals & Latency Benchmarks

Evaluated against [`evals/golden_utterances.json`](evals/golden_utterances.json) — 25 diverse, messy spoken transcripts including filler words, multi-intent utterances, ambiguous relative dates, numeric chart prompts, Mermaid workflows, and technical specs.

| Metric | Result (`DEMO_MODE` baseline) | Target |
| --- | --- | --- |
| **Intent Classification Accuracy** | **96.0%** (24/25) | ≥ 90.0% |
| **JSON Schema Validity Rate** | **100.0%** (25/25) | 100.0% |
| **Chart / Mermaid Extraction Recall** | **100.0%** (5/5) | ≥ 90.0% |
| **Due-Date Extraction Recall** | **100.0%** (7/7) | ≥ 85.0% |
| **P50 Latency (end-to-end HTTP)** | **0.61 ms** | < 800 ms |
| **P95 Latency (end-to-end HTTP)** | **1.72 ms** | < 1,500 ms |
| **Cost per 10,000 thoughts (Free / Ollama / Demo)** | **$0.00** | $0.00 |
| **Paid Equivalent (10k thoughts @ $0.15/$0.60 per 1M tok)** | **$1.29** | Reference |

Full per-utterance breakdown (including edge-case miss `eval-04` and confidence-gated multi-intent `eval-25`): [`evals/eval_report.md`](evals/eval_report.md).

Re-run benchmarks yourself:
```bash
python3 evals/run_evals.py
# Or compare live free-tier Gemini / local Ollama:
EVAL_PROVIDER=gemini python3 evals/run_evals.py
EVAL_PROVIDER=ollama python3 evals/run_evals.py
```

---

## Core Features

- **One-Tap Voice Capture (PWA):** Large press-to-talk mic button using the browser Web Speech API, with text-input fallback, audio upload stub, and 1-click **Simulate Voice Input**.
- **Strict JSON Intent Router:** Returns validated JSON (`intent`, `title`, `project_tag`, `summary`, `action_items`, `due_date`, `mermaid_or_chart_data`, `confidence`).
- **Confidence Gating:** Utterances scoring `< 0.75` automatically display a **Review** badge for human verification.
- **Auto-Rendered Visuals:** Speaks numeric funnels/trends → renders **Recharts** bar/line/pie charts. Speaks workflows → renders live **Mermaid** diagrams.
- **Local-First Markdown Vault:** IndexedDB (Dexie.js) persistence + 1-click YAML-frontmatter `.md` export (File System Access API folder sync with browser download fallback).
- **Optional Google Workspace Sync:** Routes reminders to Google Tasks/Calendar and notes/ideas/specs/charts to Google Docs via Apps Script webhook (simulated in Demo Mode).
- **Chrome Extension (Manifest V3):** Located in [`extension/`](extension/) — captures active tab URL/title as context, posts to local API or saves offline to `chrome.storage.local`, and exports `.md`.

---

## Repository Structure

```text
voice-thought-os/
├── app/                  # React + Vite + TypeScript + Tailwind PWA
├── server/               # Express LLM Router (Gemini / Ollama / Demo) + Google Connector
├── extension/            # Chrome Extension (Manifest V3)
├── evals/                # 25-utterance golden dataset + run_evals.py + eval_report.md
├── scripts/              # generate_deck.py + Playwright smoke_test.mjs
├── docs/                 # pitch-deck.pptx + architecture.md + screenshots/
├── .env.example
├── docker-compose.yml
└── README.md
```

## Testing

```bash
npm --prefix server test      # Unit tests: JSON parser, intent router, Markdown serializer
npm --prefix app run build    # TypeScript check + Vite production build
```

## License

MIT — open source and free to self-host.
