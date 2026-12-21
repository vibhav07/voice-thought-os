---
description: End-to-end workflow to plan, implement, evaluate, visually verify, and ship a feature in voice-thought-os.
---

# Feature Ship Workflow

1. **Align with `product.md`:** Confirm the change fits the v1.x/v2.0 scope, zero-cost local-first constraint, and Apple minimalist design contract. Update `product.md` if introducing a new product decision.
2. **Implement cleanly:**
   - Keep `server/src/schema.js` and `app/src/types.ts` in sync.
   - Preserve `DEMO_MODE=true` compatibility and all `data-testid` attributes.
   - Respect `.agent/rules/design-system.md` and `.agent/rules/ai-router-invariants.md`.
3. **Run unit tests & production build:**
   ```bash
   npm --prefix server test
   npm --prefix app run build
   ```
4. **If routing/prompt logic changed, re-run AI evals:**
   ```bash
   python3 evals/run_evals.py
   ```
   Verify schema validity is `100.0%` and intent accuracy is `≥ 90.0%`.
5. **If UI changed, verify visually with Playwright:**
   - Restart Vite if `app/tailwind.config.js` changed.
   - Run `node scripts/smoke_test.mjs` and confirm `0` console errors and `0` page errors.
   - Inspect `docs/screenshots/01-inbox-dashboard.png`, `02-chart-rendering.png`, and `03-capture-and-export.png` directly to verify contrast, spacing, alignment, and responsiveness.
6. **Refresh pitch deck (when screenshots or eval numbers changed):**
   ```bash
   .venv/bin/python scripts/generate_deck.py
   ```
7. **Commit & push cleanly:**
   - Verify `git status` excludes `node_modules/`, `.env`, `.venv/`, and `dist/`.
   - Use a clear conventional commit message (`feat:`, `fix:`, `chore:`, `docs:`) and push to `origin main`.
