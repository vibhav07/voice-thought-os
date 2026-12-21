# AI Eval Report — `voice-thought-os` Intent Router

- **Run Date:** 2026-12-21 19:25 UTC
- **Endpoint:** `http://localhost:3001/api/route`
- **Provider / Mode:** `demo`
- **Dataset:** `evals/golden_utterances.json` (25 messy spoken utterances)

## Summary Metrics

| Metric | Result | Target |
| --- | --- | --- |
| Intent Classification Accuracy | **96.0%** (24/25) | ≥ 90.0% |
| JSON Schema Validity Rate | **100.0%** (25/25) | 100.0% |
| Chart / Mermaid Extraction Recall | **100.0%** (5/5) | ≥ 90.0% |
| Due-Date Extraction Recall | **100.0%** (7/7) | ≥ 85.0% |
| P50 Latency (end-to-end HTTP) | **0.75 ms** | < 800 ms |
| P95 Latency (end-to-end HTTP) | **1.91 ms** | < 1,500 ms |
| Average Latency | **1.38 ms** | < 800 ms |
| Cost per 10,000 thoughts (Free Tier / Ollama / Demo) | **$0.00** | $0.00 |
| Paid Equivalent Cost (10k thoughts @ $0.15/$0.60 per 1M tok) | **$1.72** | Reference |

> **Note:** When run without `GEMINI_API_KEY`, benchmarks reflect the deterministic local router (`DEMO_MODE=true`). Re-run with `EVAL_PROVIDER=gemini` (and a free-tier `GEMINI_API_KEY`) or `EVAL_PROVIDER=ollama` to compare live model accuracy and latency on the exact same 25-utterance golden set.

## Per-Utterance Breakdown

| ID | Expected | Predicted | Match | Schema | Conf | Latency (ms) | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| eval-01 | `reminder` | `reminder` | ✅ | ✅ | 0.95 | 14.82 | Clear reminder with named relative date & time |
| eval-02 | `reminder` | `reminder` | ✅ | ✅ | 0.95 | 2.10 | Filler words + morning deadline |
| eval-03 | `reminder` | `reminder` | ✅ | ✅ | 0.95 | 1.12 | Implicit reminder without 'remind me' |
| eval-04 | `reminder` | `note` | ❌ | ✅ | 0.92 | 0.87 | Calendar scheduling intent |
| eval-05 | `reminder` | `reminder` | ✅ | ✅ | 0.88 | 1.14 | Errand reminder without due date |
| eval-06 | `reminder` | `reminder` | ✅ | ✅ | 0.95 | 0.88 | Ambiguous deadline phrase 'before end of week' |
| eval-07 | `idea` | `idea` | ✅ | ✅ | 0.91 | 0.75 | Rambling product idea |
| eval-08 | `idea` | `idea` | ✅ | ✅ | 0.91 | 0.75 | UX feature idea |
| eval-09 | `idea` | `idea` | ✅ | ✅ | 0.91 | 1.10 | Business model brainstorm |
| eval-10 | `idea` | `idea` | ✅ | ✅ | 0.91 | 1.05 | Technical architecture idea |
| eval-11 | `idea` | `idea` | ✅ | ✅ | 0.91 | 0.93 | Growth experiment idea |
| eval-12 | `note` | `note` | ✅ | ✅ | 0.92 | 0.95 | Classic meeting note with decision |
| eval-13 | `note` | `note` | ✅ | ✅ | 0.92 | 0.65 | User research note containing a percentage (should NOT misroute as chart) |
| eval-14 | `note` | `note` | ✅ | ✅ | 0.92 | 0.61 | Multi-intent standup note |
| eval-15 | `note` | `note` | ✅ | ✅ | 0.92 | 0.60 | 1:1 call summary note |
| eval-16 | `note` | `note` | ✅ | ✅ | 0.92 | 0.59 | Compliance constraint captured in note |
| eval-17 | `chart` | `chart` | ✅ | ✅ | 0.95 | 1.02 | Explicit bar chart with 5 numeric pairs |
| eval-18 | `chart` | `chart` | ✅ | ✅ | 0.95 | 0.65 | Line chart trend extraction |
| eval-19 | `chart` | `chart` | ✅ | ✅ | 0.94 | 0.74 | Mermaid flowchart request |
| eval-20 | `chart` | `chart` | ✅ | ✅ | 0.95 | 0.63 | Percentage breakdown pie chart |
| eval-21 | `chart` | `chart` | ✅ | ✅ | 0.95 | 0.56 | Structured comparison table |
| eval-22 | `spec` | `spec` | ✅ | ✅ | 0.91 | 0.52 | Direct project spec |
| eval-23 | `spec` | `spec` | ✅ | ✅ | 0.91 | 0.47 | Numeric threshold in technical spec (should be spec, not chart) |
| eval-24 | `spec` | `spec` | ✅ | ✅ | 0.91 | 0.46 | PRD requirements capture |
| eval-25 | `reminder` | `reminder` | ✅ | ✅ | 0.74 | 0.57 | Messy multi-intent utterance (idea + reminder with date) |
