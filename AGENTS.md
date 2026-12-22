# `AGENTS.md` — Agentic Development Guide for `voice-thought-os`

Read [`product.md`](product.md) first for product vision, design contract, and active roadmap. Follow `.agent/rules/*` on every edit and `.agent/workflows/feature-ship.md` when shipping changes.

## Repository Map

```text
voice-thought-os/
├── app/                     # React 18 + Vite + TypeScript + Tailwind v3 + Framer Motion PWA
│   ├── public/              # manifest.json, sw.js, icon.svg
│   └── src/
│       ├── App.tsx          # Header, segmented filters, bento grid, toast, state orchestration
│       ├── db.ts            # Dexie.js IndexedDB schema + 8 fallback demo thoughts
│       ├── types.ts         # Shared Thought & MermaidOrChartData TypeScript types
│       ├── lib/api.ts       # Client wrappers for /api/health, /api/route, /api/sync/google
│       ├── lib/markdown.ts  # YAML frontmatter serializer + File System Access API export
│       └── components/      # VoiceCapture.tsx, ThoughtCard.tsx, ChartRenderer.tsx
├── server/                  # Node.js (ESM) + Express + Zod proxy (:3001)
│   ├── src/
│   │   ├── index.js         # REST endpoints (/api/health, /api/route, /api/export/markdown, /api/sync/google)
│   │   ├── router.js        # parseRouterJson, deterministicMockRoute, Gemini & Ollama adapters
│   │   ├── schema.js        # Zod strict JSON contract (ThoughtRouteSchema)
│   │   ├── markdown.js      # Server-side YAML Markdown serializer
│   │   ├── demoSamples.js   # Pre-seeded demo thoughts & simulation utterances
│   │   └── connectors/      # googleWorkspace.js (Apps Script webhook + OAuth v2 stub)
│   └── tests/router.test.js # Built-in node:test unit tests
├── extension/               # Chrome Extension (Manifest V3) with activeTab context & offline storage
├── evals/                   # golden_utterances.json (25 cases) + run_evals.py + eval_report.md
├── scripts/                 # smoke_test.mjs (Playwright) + generate_deck.py (python-pptx)
├── docs/                    # architecture.md, pitch-deck.pptx, screenshots/
├── .agent/rules/            # Design system & AI router invariants
└── .agent/workflows/        # Reusable shipping checklist
```

## Key Commands

```bash
# Run locally (two terminals)
npm --prefix server start                  # API proxy on http://localhost:3001
npm --prefix app run dev -- --port 5173    # Vite PWA on http://localhost:5173

# Verification suite
npm --prefix server test                   # Unit tests (JSON parser, router, Markdown)
npm --prefix app run build                 # TypeScript check (tsc --noEmit) + Vite build
python3 evals/run_evals.py                 # 25-utterance AI evals -> evals/eval_report.md
node scripts/smoke_test.mjs                # Playwright E2E (0 console/page errors) + screenshots
.venv/bin/python scripts/generate_deck.py  # Rebuild docs/pitch-deck.pptx from latest evals & shots
```

## Agent Operating Rules & Gotchas

1. **Preserve Test Hooks:** Always keep `data-testid="simulate-voice-btn"`, `data-testid="thought-card"`, `data-intent={thought.intent}`, and `data-testid="filter-{id}"` intact so `scripts/smoke_test.mjs` stays green.
2. **Tailwind v3 Config Reload:** Whenever `app/tailwind.config.js` is edited, **restart the Vite dev server** so custom theme tokens compile into the live CSS bundle.
3. **Framer Motion Safety:**
   - Any component rendered directly inside `<AnimatePresence mode="popLayout">` **must** use `forwardRef` (`ThoughtCard`).
   - Always put unique `key` props on opposite branches of conditional `<motion.div>` renders (e.g., `key="empty-state"` vs. `key="thought-grid"`) so React doesn't leak `initial={{ opacity: 0 }}` onto the loaded grid.
   - Animate `opacity` with a short tween duration (`0.2–0.3s`), not a slow spring.
   - Don't combine `-translate-x-1/2` with Framer Motion transform animations on the same element; use a fixed flex wrapper for horizontal centering.
4. **Visual Verification Required:** Never claim a UI change is done from `vite build` alone. Run `node scripts/smoke_test.mjs` and inspect `docs/screenshots/*.png` with `read_file` to catch contrast, centering, or overflow bugs.
5. **Localhost Proxy in Sandboxed Shells:** When running inside a sandbox, Vite's `/api` proxy and Python `evals/run_evals.py` need permission to talk to `http://localhost:3001`.
6. **Commit Hygiene:** Never commit `node_modules/`, `.env`, `.venv/`, or `dist/`. Keep commits focused and update `product.md` / `evals/eval_report.md` when product behavior or routing metrics change.
7. **Session Batching & Deployment Cadence:**
   - **Local-First Iteration (Save Free-Tier Deploys):** Do **not** `git push` or trigger GitHub Pages deployments after individual changes. Keep all commits local on `dev` until the user explicitly approves a push/deploy.
   - **5-Job Session Cap & Validation:** Scope each session to at most **5 discrete jobs**. Validate each job locally (tests, build, and smoke check as appropriate) before moving to the next.
   - **Sync-to-Prod Gate:** After every **5th completed job** — or whenever the user explicitly says to push/deploy — ask the user whether they want to sync `dev` → `main` (prod) and push a single deployment.
   - **No Parallel Dev/Stage Deploys:** Only deploy production (`main`) when approved, avoiding redundant free-tier CI/Pages runs.
