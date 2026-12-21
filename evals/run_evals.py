#!/usr/bin/env python3
"""Benchmark runner for voice-thought-os intent router.

Measures:
- Intent Classification Accuracy (%)
- JSON Schema Validity Rate (%)
- Chart/Mermaid Extraction Recall (%)
- P50 / P95 Latency (ms)
- Token Cost Estimate ($0.00 free tier vs. paid LLM equivalent)
"""

import json
import os
import statistics
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
GOLDEN_PATH = ROOT / "golden_utterances.json"
REPORT_PATH = ROOT / "eval_report.md"
API_URL = os.environ.get("EVAL_API_URL", "http://localhost:3001/api/route")

VALID_INTENTS = {"idea", "reminder", "note", "chart", "spec"}
REQUIRED_KEYS = {
    "intent",
    "title",
    "project_tag",
    "summary",
    "action_items",
    "due_date",
    "mermaid_or_chart_data",
    "confidence",
}


def validate_schema(payload: dict) -> tuple[bool, str]:
    missing = REQUIRED_KEYS - set(payload.keys())
    if missing:
        return False, f"missing keys: {sorted(missing)}"
    if payload["intent"] not in VALID_INTENTS:
        return False, f"invalid intent: {payload['intent']}"
    if not isinstance(payload["title"], str) or not payload["title"].strip():
        return False, "invalid title"
    if not isinstance(payload["project_tag"], str) or not payload["project_tag"].strip():
        return False, "invalid project_tag"
    if not isinstance(payload["action_items"], list):
        return False, "action_items must be list"
    conf = payload["confidence"]
    if not isinstance(conf, (int, float)) or not (0.0 <= float(conf) <= 1.0):
        return False, f"confidence out of range: {conf}"
    return True, "ok"


def post_json(url: str, body: dict) -> dict:
    data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def percentile(values: list[float], pct: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    k = (len(ordered) - 1) * (pct / 100.0)
    f = int(k)
    c = min(f + 1, len(ordered) - 1)
    if f == c:
        return ordered[f]
    return ordered[f] + (ordered[c] - ordered[f]) * (k - f)


def main() -> int:
    utterances = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))
    provider_mode = os.environ.get("EVAL_PROVIDER", "auto")

    rows = []
    latencies = []
    intent_correct = 0
    schema_valid = 0
    chart_expected = 0
    chart_hits = 0
    due_expected = 0
    due_hits = 0
    total_input_tokens = 0
    total_output_tokens = 0
    detected_provider = "demo"

    for item in utterances:
        t0 = time.perf_counter()
        try:
            res = post_json(
                API_URL,
                {
                    "transcript": item["transcript"],
                    "provider": provider_mode,
                },
            )
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            latencies.append(elapsed_ms)
            detected_provider = res.get("provider", detected_provider)

            ok_schema, schema_msg = validate_schema(res)
            if ok_schema:
                schema_valid += 1

            pred_intent = res.get("intent", "error")
            is_intent_ok = pred_intent == item["expected_intent"]
            if is_intent_ok:
                intent_correct += 1

            has_chart = res.get("mermaid_or_chart_data") is not None
            if item.get("expected_has_chart"):
                chart_expected += 1
                if has_chart:
                    chart_hits += 1

            has_due = res.get("due_date") is not None
            if item.get("expected_has_due_date"):
                due_expected += 1
                if has_due:
                    due_hits += 1

            # Rough token estimates (1 token ≈ 4 chars)
            in_tok = max(1, (len(item["transcript"]) + 420) // 4)
            out_tok = max(1, len(json.dumps(res)) // 4)
            total_input_tokens += in_tok
            total_output_tokens += out_tok

            rows.append(
                {
                    "id": item["id"],
                    "expected": item["expected_intent"],
                    "predicted": pred_intent,
                    "ok": is_intent_ok,
                    "schema": ok_schema,
                    "conf": float(res.get("confidence", 0.0)),
                    "latency_ms": elapsed_ms,
                    "note": schema_msg if not ok_schema else item["notes"],
                }
            )
        except Exception as exc:  # noqa: BLE001
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            latencies.append(elapsed_ms)
            rows.append(
                {
                    "id": item["id"],
                    "expected": item["expected_intent"],
                    "predicted": "ERROR",
                    "ok": False,
                    "schema": False,
                    "conf": 0.0,
                    "latency_ms": elapsed_ms,
                    "note": str(exc),
                }
            )

    total = len(utterances)
    intent_acc = (intent_correct / total) * 100.0
    schema_rate = (schema_valid / total) * 100.0
    chart_recall = (chart_hits / chart_expected * 100.0) if chart_expected else 100.0
    due_recall = (due_hits / due_expected * 100.0) if due_expected else 100.0
    p50 = percentile(latencies, 50)
    p95 = percentile(latencies, 95)
    avg_lat = statistics.mean(latencies) if latencies else 0.0

    # Equivalent paid API cost comparison (per 1M tokens: GPT-4o-mini ~$0.15 in / $0.60 out; Gemini Flash paid ~$0.10 in / $0.40 out)
    paid_equiv_per_run = (total_input_tokens / 1_000_000) * 0.15 + (
        total_output_tokens / 1_000_000
    ) * 0.60
    paid_equiv_10k = paid_equiv_per_run * (10_000 / total)

    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    lines = [
        "# AI Eval Report — `voice-thought-os` Intent Router",
        "",
        f"- **Run Date:** {timestamp}",
        f"- **Endpoint:** `{API_URL}`",
        f"- **Provider / Mode:** `{detected_provider}`",
        f"- **Dataset:** `evals/golden_utterances.json` ({total} messy spoken utterances)",
        "",
        "## Summary Metrics",
        "",
        "| Metric | Result | Target |",
        "| --- | --- | --- |",
        f"| Intent Classification Accuracy | **{intent_acc:.1f}%** ({intent_correct}/{total}) | ≥ 90.0% |",
        f"| JSON Schema Validity Rate | **{schema_rate:.1f}%** ({schema_valid}/{total}) | 100.0% |",
        f"| Chart / Mermaid Extraction Recall | **{chart_recall:.1f}%** ({chart_hits}/{chart_expected}) | ≥ 90.0% |",
        f"| Due-Date Extraction Recall | **{due_recall:.1f}%** ({due_hits}/{due_expected}) | ≥ 85.0% |",
        f"| P50 Latency (end-to-end HTTP) | **{p50:.2f} ms** | < 800 ms |",
        f"| P95 Latency (end-to-end HTTP) | **{p95:.2f} ms** | < 1,500 ms |",
        f"| Average Latency | **{avg_lat:.2f} ms** | < 800 ms |",
        "| Cost per 10,000 thoughts (Free Tier / Ollama / Demo) | **$0.00** | $0.00 |",
        f"| Paid Equivalent Cost (10k thoughts @ $0.15/$0.60 per 1M tok) | **${paid_equiv_10k:.2f}** | Reference |",
        "",
        "> **Note:** When run without `GEMINI_API_KEY`, benchmarks reflect the deterministic local router (`DEMO_MODE=true`). Re-run with `EVAL_PROVIDER=gemini` (and a free-tier `GEMINI_API_KEY`) or `EVAL_PROVIDER=ollama` to compare live model accuracy and latency on the exact same 25-utterance golden set.",
        "",
        "## Per-Utterance Breakdown",
        "",
        "| ID | Expected | Predicted | Match | Schema | Conf | Latency (ms) | Notes |",
        "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ]

    for r in rows:
        match_icon = "✅" if r["ok"] else "❌"
        schema_icon = "✅" if r["schema"] else "❌"
        lines.append(
            f"| {r['id']} | `{r['expected']}` | `{r['predicted']}` | {match_icon} | {schema_icon} | {r['conf']:.2f} | {r['latency_ms']:.2f} | {r['note']} |"
        )

    lines.append("")
    REPORT_PATH.write_text("\n".join(lines), encoding="utf-8")

    summary = {
        "provider": detected_provider,
        "intent_accuracy": round(intent_acc, 1),
        "schema_validity": round(schema_rate, 1),
        "chart_recall": round(chart_recall, 1),
        "due_recall": round(due_recall, 1),
        "p50_ms": round(p50, 2),
        "p95_ms": round(p95, 2),
        "paid_equiv_10k": round(paid_equiv_10k, 2),
        "passed": intent_correct,
        "total": total,
    }
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
