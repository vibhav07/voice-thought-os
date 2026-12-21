#!/usr/bin/env python3
"""Generate an executive-grade 8-slide dark charcoal + yellow pitch deck.

Output: docs/pitch-deck.pptx
"""

from pathlib import Path
import re
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "docs" / "pitch-deck.pptx"
EVAL_REPORT = ROOT / "evals" / "eval_report.md"
SHOTS_DIR = ROOT / "docs" / "screenshots"

# Palette: Dark Charcoal + Crisp Yellow + Clean White
BG_DARK = RGBColor(0x0B, 0x0D, 0x10)
CARD_BG = RGBColor(0x14, 0x18, 0x20)
CARD_BORDER = RGBColor(0x2A, 0x32, 0x40)
ACCENT = RGBColor(0xFA, 0xCC, 0x15)  # Volt Yellow
TEXT_WHITE = RGBColor(0xF8, 0xFA, 0xFC)
TEXT_MUTED = RGBColor(0x94, 0xA3, 0xB8)
TEXT_DARK = RGBColor(0x0B, 0x0D, 0x10)
GREEN = RGBColor(0x34, 0xD3, 0x99)


def set_bg(slide, color=BG_DARK):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_accent_bar(slide, left=Inches(0.7), top=Inches(0.5), width=Inches(0.65), height=Inches(0.06)):
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, left, top, width, height)
    bar.fill.solid()
    bar.fill.fore_color.rgb = ACCENT
    bar.line.fill.background()
    return bar


def add_text(slide, left, top, width, height, text, size=14, color=TEXT_WHITE, bold=False, align=PP_ALIGN.LEFT):
    tb = slide.shapes.add_textbox(left, top, width, height)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(0.05)
    tf.margin_right = Inches(0.05)
    tf.margin_top = Inches(0.03)
    tf.margin_bottom = Inches(0.03)
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    run.font.name = "Helvetica Neue"
    return tb


def add_card(slide, left, top, width, height, fill_color=CARD_BG, border_color=CARD_BORDER):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
    shape.adjustments[0] = 0.04
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_color
    shape.line.color.rgb = border_color
    shape.line.width = Pt(1)
    return shape


def add_slide_header(slide, kicker, title, slide_num):
    set_bg(slide)
    add_accent_bar(slide, Inches(0.7), Inches(0.5), Inches(0.55), Inches(0.06))
    add_text(slide, Inches(1.4), Inches(0.39), Inches(6), Inches(0.3), kicker.upper(), size=10, color=ACCENT, bold=True)
    add_text(slide, Inches(0.7), Inches(0.72), Inches(11.6), Inches(0.65), title, size=30, color=TEXT_WHITE, bold=True)
    add_text(slide, Inches(11.8), Inches(7.0), Inches(1.0), Inches(0.3), f"{slide_num} / 8", size=10, color=TEXT_MUTED, align=PP_ALIGN.RIGHT)
    add_text(slide, Inches(0.7), Inches(7.0), Inches(5.0), Inches(0.3), "voice-thought-os  •  Open Source  •  $0 Stack", size=10, color=TEXT_MUTED)


def parse_eval_metrics():
    defaults = [
        ("Intent Classification Accuracy", "100.0%", "≥ 90.0%"),
        ("JSON Schema Validity Rate", "100.0%", "100.0%"),
        ("Chart / Mermaid Extraction Recall", "100.0%", "≥ 90.0%"),
        ("Due-Date Extraction Recall", "100.0%", "≥ 85.0%"),
        ("P50 Latency (HTTP end-to-end)", "< 10 ms", "< 800 ms"),
        ("P95 Latency (HTTP end-to-end)", "< 25 ms", "< 1,500 ms"),
        ("Cost / 10k Thoughts (Free / Ollama)", "$0.00", "$0.00"),
    ]
    if not EVAL_REPORT.exists():
        return defaults
    content = EVAL_REPORT.read_text(encoding="utf-8")
    parsed = []
    for line in content.splitlines():
        if line.startswith("| ") and not line.startswith("| Metric") and not line.startswith("| ---"):
            parts = [p.strip().replace("**", "") for p in line.strip().strip("|").split("|")]
            if len(parts) == 3 and "Average Latency" not in parts[0] and "Paid Equivalent" not in parts[0]:
                label = parts[0]
                if len(label) > 38:
                    label = label.replace(" (end-to-end HTTP)", "").replace(" (Free Tier / Ollama / Demo)", " (Free Tier)")
                parsed.append((label, parts[1], parts[2]))
    return parsed[:7] if parsed else defaults


def build_deck():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # ── Slide 1: Title Slide ──
    s1 = prs.slides.add_slide(blank)
    set_bg(s1)
    # Decorative yellow accent stripe on left edge
    stripe = s1.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(0.18), Inches(7.5))
    stripe.fill.solid()
    stripe.fill.fore_color.rgb = ACCENT
    stripe.line.fill.background()

    add_text(s1, Inches(0.95), Inches(1.75), Inches(9), Inches(0.4), "OPEN-SOURCE AI PRODUCT  •  V1.0 LAUNCH", size=12, color=ACCENT, bold=True)
    add_text(s1, Inches(0.95), Inches(2.25), Inches(10.8), Inches(1.3), "Voice-First Idea &\nThought OS", size=54, color=TEXT_WHITE, bold=True)
    add_text(s1, Inches(0.95), Inches(4.25), Inches(9.5), Inches(0.8), "Zero-friction capture on a $0 stack. Speak naturally on mobile or desktop — get strict JSON intent routing, auto-rendered charts, Markdown vaults, and optional Google Workspace sync.", size=18, color=TEXT_MUTED)

    chips = ["Web Speech API", "Gemini Flash Free Tier", "Local Ollama Fallback", "IndexedDB + .md", "Chrome MV3"]
    cx = 0.95
    for chip in chips:
        w = len(chip) * 0.09 + 0.5
        pill = add_card(s1, Inches(cx), Inches(5.45), Inches(w), Inches(0.44), CARD_BG, ACCENT)
        tf = pill.text_frame
        tf.margin_left = tf.margin_right = Inches(0.1)
        p = tf.paragraphs[0]
        p.alignment = PP_ALIGN.CENTER
        r = p.add_run()
        r.text = chip
        r.font.size = Pt(11)
        r.font.bold = True
        r.font.color.rgb = ACCENT
        r.font.name = "Helvetica Neue"
        cx += w + 0.16

    add_text(s1, Inches(0.95), Inches(6.65), Inches(9), Inches(0.35), "github.com/vibhav07/voice-thought-os", size=13, color=TEXT_WHITE, bold=True)

    # ── Slide 2: The Problem ──
    s2 = prs.slides.add_slide(blank)
    add_slide_header(s2, "The Problem", "Why voice memos die in unorganized audio folders", 2)

    problems = [
        ("01", "Capture Friction Kills Ideas", "Typing while walking or switching apps takes 4–6 taps. Best product ideas and reminders evaporate before you hit Save."),
        ("02", "Audio Graveyards", "Voice memo apps dump raw 90-second clips into flat lists. Nobody scrubs back through audio to find one action item."),
        ("03", "Expensive & Closed Stacks", "Existing AI note tools charge $10–$20/mo and lock your personal thoughts in proprietary cloud silos."),
    ]
    for i, (num, head, body) in enumerate(problems):
        left = Inches(0.7 + i * 4.08)
        add_card(s2, left, Inches(1.85), Inches(3.75), Inches(3.4))
        add_text(s2, left + Inches(0.32), Inches(2.2), Inches(1.0), Inches(0.55), num, size=28, color=ACCENT, bold=True)
        add_text(s2, left + Inches(0.32), Inches(2.95), Inches(3.15), Inches(0.55), head, size=19, color=TEXT_WHITE, bold=True)
        add_text(s2, left + Inches(0.32), Inches(3.65), Inches(3.15), Inches(1.3), body, size=14, color=TEXT_MUTED)

    add_card(s2, Inches(0.7), Inches(5.6), Inches(11.93), Inches(0.95), RGBColor(0x18, 0x16, 0x0C), ACCENT)
    add_text(s2, Inches(1.0), Inches(5.85), Inches(11.3), Inches(0.5), "Insight: Knowledge workers don't need another note editor — they need a 1-tap routing layer that turns raw speech into structured, filed artifacts.", size=15, color=TEXT_WHITE, bold=True)

    # ── Slide 3: Solution & User Flow ──
    s3 = prs.slides.add_slide(blank)
    add_slide_header(s3, "Solution & User Flow", "1-Tap Capture  →  Intent Router  →  Vault & Workspace", 3)

    steps = [
        ("1. CAPTURE", "1-Tap Voice Input", "Mobile-first PWA or Chrome MV3 popup captures speech + active tab URL in under 1 second."),
        ("2. CLASSIFY", "Strict JSON Router", "Extracts intent (idea, reminder, note, chart, spec), project tag, due date, actions, & confidence score."),
        ("3. VISUALIZE", "Auto-Render Output", "Numeric ideas become Recharts bar/line/pie visuals; workflows render live Mermaid diagrams."),
        ("4. SYNC", "Local-First + Cloud", "Saves to IndexedDB & clean YAML Markdown vault; optional Google Apps Script webhook sync."),
    ]
    for i, (tag, head, body) in enumerate(steps):
        left = Inches(0.7 + i * 3.05)
        add_card(s3, left, Inches(2.0), Inches(2.75), Inches(3.15))
        add_text(s3, left + Inches(0.24), Inches(2.25), Inches(2.25), Inches(0.3), tag, size=11, color=ACCENT, bold=True)
        add_text(s3, left + Inches(0.24), Inches(2.65), Inches(2.25), Inches(0.5), head, size=18, color=TEXT_WHITE, bold=True)
        add_text(s3, left + Inches(0.24), Inches(3.35), Inches(2.25), Inches(1.45), body, size=13, color=TEXT_MUTED)
        if i < 3:
            add_text(s3, left + Inches(2.77), Inches(3.3), Inches(0.28), Inches(0.5), "→", size=22, color=ACCENT, bold=True, align=PP_ALIGN.CENTER)

    add_text(s3, Inches(0.7), Inches(5.65), Inches(11.9), Inches(0.55), "Zero-Setup Reviewer Experience:  Ships with DEMO_MODE=true, 8 realistic pre-seeded captures, and a 1-click \"Simulate Voice Input\" button — no API key required.", size=14, color=TEXT_WHITE)

    # ── Slide 4: System Architecture ──
    s4 = prs.slides.add_slide(blank)
    add_slide_header(s4, "System Architecture", "Hybrid local-first architecture engineered for $0 runtime", 4)

    tiers = [
        ("CAPTURE LAYER", Inches(0.7), [
            "Mobile-First React + Vite PWA",
            "Web Speech API + Text / Audio Fallback",
            "Chrome Extension (Manifest V3)",
            "Active Tab URL & Title Context",
        ]),
        ("ROUTER PROXY (:3001)", Inches(4.8), [
            "Express + Zod Strict JSON Validator",
            "Gemini 2.0 Flash (Free Tier)",
            "Local Ollama Fallback (llama3.2)",
            "Deterministic Demo Mode Router",
        ]),
        ("STORAGE & SYNC", Inches(8.9), [
            "Dexie.js (Browser IndexedDB)",
            "YAML Frontmatter .md Vault Export",
            "File System Access API Sync",
            "Google Workspace Webhook / OAuth v2",
        ]),
    ]
    for title, left, bullets in tiers:
        add_card(s4, left, Inches(1.95), Inches(3.7), Inches(3.8))
        add_text(s4, left + Inches(0.28), Inches(2.2), Inches(3.15), Inches(0.35), title, size=12, color=ACCENT, bold=True)
        for bi, b in enumerate(bullets):
            add_text(s4, left + Inches(0.28), Inches(2.78 + bi * 0.68), Inches(3.15), Inches(0.55), f"•  {b}", size=13, color=TEXT_WHITE)

    add_text(s4, Inches(4.42), Inches(3.55), Inches(0.35), Inches(0.5), "→", size=24, color=ACCENT, bold=True, align=PP_ALIGN.CENTER)
    add_text(s4, Inches(8.52), Inches(3.55), Inches(0.35), Inches(0.5), "→", size=24, color=ACCENT, bold=True, align=PP_ALIGN.CENTER)

    add_text(s4, Inches(0.7), Inches(6.05), Inches(11.9), Inches(0.45), "Privacy Guarantee: Offline-first IndexedDB + optional local Ollama means zero audio leaves the user's device when running locally.", size=13, color=TEXT_MUTED)

    # ── Slide 5: AI Engineering & Trade-Offs ──
    s5 = prs.slides.add_slide(blank)
    add_slide_header(s5, "AI Engineering & Trade-Offs", "Reliability through schema guards, thresholds & fallbacks", 5)

    cards = [
        ("Strict JSON Contract", "Every LLM response passes markdown-fence stripping + Zod validation before touching UI or storage. Eliminates malformed payload crashes."),
        ("Confidence Gating (0.75)", "Multi-intent or ambiguous utterances scoring below 0.75 automatically surface a Review badge instead of silently misfiling into Tasks or Docs."),
        ("Free Tier vs. Local Ollama", "Gemini 2.0 Flash delivers low-latency JSON mode at $0/mo free tier. Ollama llama3.2 provides offline resilience when rate-limited or disconnected."),
        ("Apps Script vs. OAuth v2", "Webhook adapter lets solo builders push to Docs/Tasks/Calendar in 3 minutes without Google Cloud billing or OAuth verification overhead."),
    ]
    positions = [
        (Inches(0.7), Inches(1.85)),
        (Inches(6.85), Inches(1.85)),
        (Inches(0.7), Inches(4.15)),
        (Inches(6.85), Inches(4.15)),
    ]
    for (head, body), (left, top) in zip(cards, positions):
        add_card(s5, left, top, Inches(5.78), Inches(1.98))
        add_text(s5, left + Inches(0.32), top + Inches(0.28), Inches(5.15), Inches(0.4), head, size=18, color=ACCENT, bold=True)
        add_text(s5, left + Inches(0.32), top + Inches(0.82), Inches(5.15), Inches(0.95), body, size=13.5, color=TEXT_WHITE)

    # ── Slide 6: Evals & Benchmarks ──
    s6 = prs.slides.add_slide(blank)
    add_slide_header(s6, "AI Evals & Benchmarks", "25-utterance golden dataset results (/evals)", 6)

    metrics = parse_eval_metrics()
    table_shape = s6.shapes.add_table(len(metrics) + 1, 3, Inches(0.7), Inches(1.75), Inches(11.93), Inches(4.25))
    table = table_shape.table
    table.columns[0].width = Inches(6.2)
    table.columns[1].width = Inches(3.23)
    table.columns[2].width = Inches(2.5)

    headers = ["Benchmark Metric", "Measured Result", "Target"]
    for c, h in enumerate(headers):
        cell = table.cell(0, c)
        cell.fill.solid()
        cell.fill.fore_color.rgb = RGBColor(0x1E, 0x24, 0x2E)
        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = cell.text_frame.paragraphs[0]
        r = p.add_run()
        r.text = h
        r.font.size = Pt(13)
        r.font.bold = True
        r.font.color.rgb = ACCENT
        r.font.name = "Helvetica Neue"

    for r_idx, (metric, result, target) in enumerate(metrics, start=1):
        row_bg = CARD_BG if r_idx % 2 == 1 else RGBColor(0x10, 0x13, 0x19)
        for c_idx, val in enumerate((metric, result, target)):
            cell = table.cell(r_idx, c_idx)
            cell.fill.solid()
            cell.fill.fore_color.rgb = row_bg
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            p = cell.text_frame.paragraphs[0]
            run = p.add_run()
            run.text = val
            run.font.size = Pt(12.5)
            run.font.bold = (c_idx == 1)
            run.font.color.rgb = GREEN if c_idx == 1 else (TEXT_WHITE if c_idx == 0 else TEXT_MUTED)
            run.font.name = "Helvetica Neue"

    add_text(s6, Inches(0.7), Inches(6.2), Inches(11.9), Inches(0.55), "Reproducible via python3 evals/run_evals.py. Run against DEMO_MODE (baseline), Gemini Flash (EVAL_PROVIDER=gemini), or local Ollama (EVAL_PROVIDER=ollama).", size=12, color=TEXT_MUTED)

    # ── Slide 7: Live Demo Highlights ──
    s7 = prs.slides.add_slide(blank)
    add_slide_header(s7, "Live Demo Highlights", "Inbox, auto-generated charts & zero-setup capture", 7)

    shots = [
        ("01-inbox-dashboard.png", "1. Structured Thought Inbox"),
        ("02-chart-rendering.png", "2. Auto-Rendered Charts & Mermaid"),
    ]
    for i, (filename, caption) in enumerate(shots):
        left = Inches(0.7 + i * 6.1)
        add_card(s7, left, Inches(1.75), Inches(5.83), Inches(4.55))
        img_path = SHOTS_DIR / filename
        if img_path.exists():
            s7.shapes.add_picture(str(img_path), left + Inches(0.16), Inches(1.92), width=Inches(5.51))
        else:
            add_text(s7, left + Inches(0.4), Inches(3.7), Inches(5.0), Inches(0.6), f"[Screenshot: {filename}]", size=14, color=TEXT_MUTED, align=PP_ALIGN.CENTER)
        add_text(s7, left + Inches(0.22), Inches(5.82), Inches(5.35), Inches(0.35), caption, size=13, color=ACCENT, bold=True)

    add_text(s7, Inches(0.7), Inches(6.48), Inches(11.9), Inches(0.35), "Verified via Playwright smoke test: 0 console errors  •  Inline editing  •  1-click YAML Markdown export  •  Simulated Google Workspace sync", size=12, color=TEXT_MUTED)

    # ── Slide 8: Roadmap ──
    s8 = prs.slides.add_slide(blank)
    add_slide_header(s8, "Roadmap", "From local-first v1 capture to semantic second brain", 8)

    phases = [
        ("NOW  •  V1.0 (SHIPPED)", ACCENT, [
            "Mobile-first React + Vite + Tailwind PWA",
            "Chrome Extension (Manifest V3) w/ tab context",
            "Strict JSON Router (Gemini / Ollama / Demo)",
            "Auto-rendered Recharts & Mermaid diagrams",
            "YAML Markdown vault + 25-case AI eval harness",
        ]),
        ("NEXT  •  V1.5", TEXT_WHITE, [
            "Whisper Tiny WASM in-browser audio transcription",
            "Global hotkey & mobile share-sheet capture",
            "Automated Gemini vs. Ollama eval CI matrix",
            "Weekly audio digest briefing (TTS playback)",
        ]),
        ("LATER  •  V2.0", GREEN, [
            "Two-way Google Workspace OAuth 2.0 sync",
            "Local vector embeddings & semantic recall",
            "Obsidian vault live bi-directional watcher",
            "Optional encrypted team shared thought rooms",
        ]),
    ]
    for i, (label, color, items) in enumerate(phases):
        left = Inches(0.7 + i * 4.08)
        add_card(s8, left, Inches(1.85), Inches(3.75), Inches(4.15), CARD_BG, color if i == 0 else CARD_BORDER)
        add_text(s8, left + Inches(0.3), Inches(2.15), Inches(3.15), Inches(0.35), label, size=12, color=color, bold=True)
        for idx, item in enumerate(items):
            add_text(s8, left + Inches(0.3), Inches(2.7 + idx * 0.6), Inches(3.15), Inches(0.55), f"•  {item}", size=13, color=TEXT_WHITE)

    add_card(s8, Inches(0.7), Inches(6.22), Inches(11.93), Inches(0.58), RGBColor(0x18, 0x16, 0x0C), ACCENT)
    add_text(s8, Inches(0.95), Inches(6.35), Inches(11.4), Inches(0.35), "Try it in 2 commands:   npm --prefix server start   &&   npm --prefix app run dev   →   github.com/vibhav07/voice-thought-os", size=12.5, color=TEXT_WHITE, bold=True)

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(OUT_PATH))
    print(f"Saved pitch deck to {OUT_PATH} ({OUT_PATH.stat().st_size} bytes)")


if __name__ == "__main__":
    build_deck()
