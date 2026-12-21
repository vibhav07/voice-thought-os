# `product.md` — Voice-First Idea & Thought OS (`voice-thought-os`)

> Single source of truth for product strategy, shipped v1.0 scope, design language, quality bar, and upcoming deep-dive decisions.

---

## 1. Vision & Positioning

**One-liner:** *Speak a thought. Watch it take shape.*

`voice-thought-os` is an open-source, zero-cost (`$0` stack) voice-first capture and routing layer that transforms messy spoken thoughts into structured **Ideas**, **Reminders**, **Meeting Notes**, **Project Specs**, and **Charts / Mermaid Diagrams** — saved locally to IndexedDB + YAML-frontmatter Markdown, with optional Google Workspace sync.

**Non-negotiable principles:**
1. **1-Tap Capture:** If capturing an idea takes more than 1 tap, the idea dies.
2. **Local-First & Private:** User thoughts belong in open Markdown files on their device, never trapped in a proprietary SaaS silo.
3. **Zero-Cost by Default:** Runs on free-tier infrastructure (Web Speech API, Gemini 2.0 Flash free tier, optional local Ollama `llama3.2`, browser IndexedDB, Apps Script webhook).
4. **Zero-Setup Reviewability:** Ships with `DEMO_MODE=true`, 8 realistic pre-seeded captures, and a 1-click **Simulate Voice Input** trigger so anyone can experience the full loop without API keys.
5. **Measured AI Reliability:** Every change to intent routing or structured extraction is benchmarked against a 25-utterance golden dataset (`evals/golden_utterances.json`).

---

## 2. Target Personas & Jobs To Be Done (JTBD)

| Persona | Situation | Core Pain | Job To Be Done |
| --- | --- | --- | --- |
| **Walking Builder / PM** | Commuting, walking, or between meetings | Opening Notion/Notes takes 4–6 taps; voice memos become unlistenable audio graveyards | Capture a rambling thought in 1 tap and find it later cleanly classified, tagged, and actionable |
| **Solo Developer / Indie Hacker** | Mid-flow coding or browsing docs | Switching windows breaks focus; loses tab URL context | Hit a lightweight Chrome MV3 popup (or hotkey) to capture a thought tied to the active tab and export `.md` |
| **Privacy-Conscious Researcher** | Interviewing users or brainstorming proprietary strategy | Won't pay `$15–$20/mo` or send raw audio to cloud storage | Route locally (Ollama fallback) and keep everything in clean Obsidian-compatible Markdown |

---

## 3. Core Product Loop

```text
[1-Tap Voice / Text / Active Tab]
            │
            ▼
[Strict JSON Intent Router (Zod)]
   ├─ DEMO_MODE=true  (deterministic baseline)
   ├─ Gemini 2.0 Flash (free tier JSON mode)
   └─ Local Ollama     (llama3.2 offline fallback)
            │
            ▼
   [Confidence Gate >= 0.75?]
     ├─ Yes → Auto-classified in Vault
     └─ No  → "Needs review" badge surfaced
            │
            ▼
[Destinations & Renderers]
   ├─ IndexedDB (Dexie.js) + Filterable Bento Inbox
   ├─ Auto-rendered Recharts (bar/line/pie) & Mermaid flows
   ├─ Local Markdown Vault (File System Access API / .md download)
   └─ Optional Google Workspace Sync (Apps Script webhook / OAuth v2 stub)
```

---

## 4. Shipped v1.0 Surface

- **Web App / PWA (`app/`):**
  - Apple-inspired minimalist light UI (`#FBFBFD` canvas, `#FFFFFF` elevated bento cards, `#1D1D1F` / `#6E6E73` ink, `#0071E3` accent).
  - Web Speech API mic capture, text fallback, audio file attachment stub, and 1-click **Simulate Voice Input**.
  - macOS-style sliding segmented filter control (`All`, `Ideas`, `Reminders`, `Notes`, `Charts`, `Specs`), project tag dropdown, and live search.
  - Inline editing, circular iOS-style action-item checkboxes, auto-rendered Recharts & Mermaid diagrams, YAML `.md` export (single + full vault bundle), and simulated/webhook Google Sync.
  - Offline PWA shell (`manifest.json` + `sw.js`).
- **Backend Router Proxy (`server/`):**
  - `GET /api/health` — Live provider & `demo_mode` status.
  - `GET /api/demo/samples` — 8 pre-seeded thoughts + simulation transcripts.
  - `POST /api/route` — Strict Zod-validated JSON routing with latency tracking and automatic fallback.
  - `POST /api/export/markdown` — Server-side Markdown serializer with YAML frontmatter.
  - `POST /api/sync/google` — Google Apps Script webhook adapter + OAuth v2 stub.
- **Chrome Extension MV3 (`extension/`):** Active tab URL/title context capture, voice/text input, local API routing with offline `chrome.storage.local` fallback, and 1-click `.md` export.
- **AI Evals Harness (`evals/`):** 25 messy spoken utterances + `run_evals.py` + `eval_report.md`.
- **Packaging & Assets (`docs/`, `scripts/`):** 8-slide `docs/pitch-deck.pptx`, architecture docs, `docker-compose.yml`, Playwright smoke test + refreshed screenshots.

---

## 5. Design System Contract

- **Inspiration:** Apple.com / macOS / iOS restraint — calm, breathable, zero clipart, zero heavy background textures.
- **Palette:** Canvas `#FBFBFD`, Card `#FFFFFF`, Subtle `#F5F5F7`, Primary Ink `#1D1D1F`, Body `#424245`, Secondary `#6E6E73`, Tertiary `#86868B`, Action Blue `#0071E3` (`#0077ED` hover), Semantic Dots (`Idea` `#FF9500`, `Reminder` `#FF3B30`, `Note` `#5856D6`, `Chart` `#0071E3`, `Spec` `#AF52DE`, `Synced` `#34C759`).
- **Typography:** Native SF Pro system stack (`-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", Inter, sans-serif`).
- **Geometry & Motion:** `rounded-[24px]` bento cards, `rounded-[28px]` capture surface, `rounded-full` pills & segmented control, frosted 54px nav bar (`bg-white/80 backdrop-blur-2xl`), subtle `framer-motion` springs (`opacity` always animated with crisp tween duration — never stuck behind unkeyed ternaries).
- Detailed rules: [`.agent/rules/design-system.md`](.agent/rules/design-system.md).

---

## 6. Quality Bar & Baseline Benchmarks

| Check | Command | Current Baseline |
| --- | --- | --- |
| Backend unit tests | `npm --prefix server test` | **6/6 passing** |
| Frontend type-check & build | `npm --prefix app run build` | **Passing** (`tsc --noEmit && vite build`) |
| E2E Playwright smoke test | `node scripts/smoke_test.mjs` | **0 console errors, 0 page errors** |
| Intent Classification Accuracy | `python3 evals/run_evals.py` | **96.0%** (24/25; `eval-04` known miss: `1:1` vs `reminder`) |
| JSON Schema Validity Rate | `python3 evals/run_evals.py` | **100.0%** (25/25) |
| Chart / Mermaid Extraction Recall | `python3 evals/run_evals.py` | **100.0%** (5/5) |
| Due-Date Extraction Recall | `python3 evals/run_evals.py` | **100.0%** (7/7) |
| Latency (DEMO_MODE HTTP) | `python3 evals/run_evals.py` | **P50 `0.61 ms` · P95 `1.72 ms`** |
| Cost / 10k thoughts | Free Tier / Ollama / Demo | **`$0.00`** (vs `$1.29` paid equivalent) |

---

## 7. Open Product Questions & Deep-Dive Backlog (v1.5 → v2.0)

*Ready for our next product discussion — pick 1–2 bets to go deep on before writing code:*

- [ ] **Real Voice Pipeline:** Move beyond Web Speech API limits — evaluate browser-local **Whisper Tiny WASM** vs. **Gemini Audio Multimodal** input for messy accents, background noise, and uploaded `.m4a`/`.mp3` memos.
- [ ] **Multi-Intent Splitting:** When a user speaks *"Idea for X, oh and remind me to call Y Tuesday"*, should the router emit an **array of atomic thoughts** instead of picking one primary intent?
- [ ] **Semantic Recall & Thought Graph:** Add local embeddings (or SQLite/IndexedDB vector index) so users can ask *"What did I say about onboarding last month?"* and auto-link related thoughts into threads.
- [ ] **Obsidian / Local Folder Sync:** Upgrade File System Access API export from single-file save to persistent two-way folder sync with conflict handling.
- [ ] **Live Weekly Digest:** Synthesize the week's captures into a 2-minute Sunday audio or Markdown briefing grouped by project tag.
- [ ] **Google Workspace v2 OAuth:** Graduate from Apps Script webhook to scoped Google OAuth 2.0 (Docs append, Tasks sync, Calendar event creation with reminders).
- [ ] **Live Model Eval Comparison:** Benchmark `DEMO_MODE` vs. `EVAL_PROVIDER=gemini` vs. `EVAL_PROVIDER=ollama` side-by-side inside `evals/eval_report.md`.
- [ ] **Distribution & Habit Loop:** Mobile PWA share sheet, Chrome extension global hotkey (`⌘+Shift+V`), and onboarding retention metrics (install → 1st capture → Week-2 retention).
