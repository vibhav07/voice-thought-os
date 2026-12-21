# Rule: AI Router & Data Invariants

Applies to all files under `server/`, `evals/`, and `app/src/lib/`.

## Strict Contract
- Every LLM or deterministic route response **must** pass `ThoughtRouteSchema.parse(...)` in `server/src/schema.js`.
- Always strip markdown code fences (` ```json ... ``` `) before `JSON.parse` inside `parseRouterJson` so local Ollama models and LLMs never break parsing.
- Valid intents are `idea`, `reminder`, `note`, `chart`, and `spec`. Any new intent must be updated simultaneously in:
  1. `server/src/schema.js` (`INTENT_VALUES`)
  2. `app/src/types.ts` (`IntentType`)
  3. `app/src/components/ThoughtCard.tsx` (`INTENT_META`)
  4. `app/src/App.tsx` (`INTENT_FILTERS`)
  5. `evals/golden_utterances.json` & `evals/run_evals.py`

## Zero-Setup & Zero-Cost Guarantee
- `DEMO_MODE=true` must always work with zero API keys, zero network calls, and deterministic responses.
- Live fallback order when `DEMO_MODE=false`: `Gemini 2.0 Flash` → `Ollama (llama3.2)` → `deterministicMockRoute` (setting `fallback_used: true`).
- Low-confidence threshold is **`0.75`**. Anything below `0.75` must visibly surface the `Needs review` state in the UI rather than silently asserting high certainty.

## Mandatory Eval Gate
- Any edit to `server/src/router.js`, `server/src/schema.js`, or system prompts requires:
  1. `npm --prefix server test` (all unit tests pass)
  2. `python3 evals/run_evals.py` (schema validity **must stay 100.0%**, intent accuracy **≥ 90.0%**)
  3. Commit updated `evals/eval_report.md` and note any accuracy/latency delta in `product.md`.
