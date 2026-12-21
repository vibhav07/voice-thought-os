# `product.md` — Voice-First Life & Work OS (`voice-thought-os`)

> Single source of truth for product strategy, v2.0 Life & Work OS architecture, Apple-inspired design contract, quality bar, and monetization roadmap.

---

## 1. Vision & Positioning

**One-liner:** *Speak a thought. Watch it organize your life.*

`voice-thought-os` is an open-source, zero-cost (`$0` stack) voice-first **Life & Work OS** that takes messy spoken brain-dumps (even while driving), automatically classifies **Work vs. Personal** inside a **single unified color-coded graph**, creates and merges **structured projects** (with 1-click Undo), breaks big goals into **15m / 30m Pomodoro micro-sprints**, lets you **Roll the Dice** to pick your next focus block based on energy & time, and bridges Google Calendar → Outlook via zero-permission `.ics` meeting invites.

**Core principles:**
1. **1-Tap / Hands-Free Capture:** Capture while driving, walking, or coding — never lose an idea or task.
2. **Unified, Not Siloed:** No hard Work/Personal toggle — one connected graph, calmly color-coded (`Work` `#0071E3` · `Personal` `#AF52DE`).
3. **Auto-Organize with Control:** Projects auto-create and merge immediately, always with **1-click Undo** plus a **5-question Life Structure calibration** that improves classification over time.
4. **Action Over Archiving:** Every big goal (e.g., *"File US Visa"*) is decomposed into **15m / 30m Pomodoro micro-sprints** with energy tags.
5. **Satisfying & Calm:** Apple-inspired clarity paired with Apple Fitness **Focus Rings**, Duolingo **streaks & XP**, a **Roll the Dice** engine, and celebratory completion animations.
6. **Zero-Cost First, Native Next:** MVP runs 100% locally in a web PWA with zero external OAuth required; roadmap graduates to a native iOS/Android app.

---

## 2. v2.0 Product Decisions (Locked)

| Area | Decision |
| --- | --- |
| **Work / Personal Separation** | Single unified graph — **no mode toggle**. Color-coded: **Work** (`#0071E3`) vs **Personal** (`#AF52DE`). |
| **Calendar Bridge (Google + Outlook)** | Outlook blocks third-party OAuth, so **Google Calendar acts as the hub**: generate `.ics` / Google→Outlook meeting invites sent to the user's work email so they just click *Accept* on their Outlook calendar. |
| **Auto-Project Clustering** | Immediately auto-create & merge into existing projects with **1-click Undo** in the toast. |
| **Life Structure Calibration** | Optional **5-question onboarding/calibration flow** (Role, Personal Focus, Peak Energy Window, Default Sprint Length, Focus Blocker) injected into router context to sharpen classification over time. |
| **Micro-Task Breakdown (Dopamine Cookies)** | Renamed from "sprint" to **Dopamine Cookie**. Complexity-based XP (`+25 XP` Low HP 15m, `+45 XP` Med HP 15m, `+90 XP` High HP 30m). New users start with **15m Low-HP cookies**; completing 2 cookies unlocks **30m High-HP cookies**. |
| **Structure Your Life Card Deck** | Dedicated **`Life`** tab in the bottom dock — 5 interactive MCQ + custom voice input cards. Each card awards **`+20 HP`** and finishing all 5 awards a **`+50 HP` bonus**, feeding the router's `life_profile`. |
| **Roll the Dice** | Picks a matching micro-sprint using **available time (15m/30m)**, **current energy level**, and **user schedule preferences** (Work Hours / Off Time / Blocked Times), with Re-roll support. |
| **Gamification** | Hybrid **Apple Fitness Focus Rings** (Capture, Focus, Shipped) + **Duolingo daily streak & XP** + celebratory confetti animation on sprint completion. |
| **Hands-Free Car Mode** | High-contrast dark Drive Mode screen with giant tap-anywhere mic and **spoken Web Speech Synthesis (TTS)** confirmations. |
| **Reading / Learning Queue** | Captured books/articles/papers auto-group into learning items with 15m/30m sprint blocks eligible for Dice Rolls. |
| **MVP Integration Scope** | Build **all UI & local workflows** end-to-end (`.ics` generator, Focus Rings, Graph, Dice + Pomodoro, Drive Mode, Preferences, 5 Qs) with zero live OAuth dependencies. |
| **Native App & Business Model** | Web PWA POC now → Capacitor/React Native wrapper for native alarms, CarPlay/Bluetooth detection, and widgets → Freemium SaaS / Pro local-first license. |

---

## 3. Core Product Loop (v2.0)

```text
[Voice / Text / Drive Mode / Chrome MV3]
            │  (includes 5-Q Life Profile + Existing Projects)
            ▼
[Strict JSON Intent Router (Zod)]
   ├─ intent, domain (work | personal), project_name (auto-merge)
   ├─ micro_tasks[] (15m / 30m, energy: low | medium | high)
   └─ related_tags[], due_date, mermaid_or_chart_data, confidence
            │
            ▼
[Auto-Connect Unified Graph  +  1-Click Undo Toast]
            │
            ├──► Inbox (Bento Cards + Checkable 15/30m Sprints + .ics Invite)
            ├──► Connection Graph (Work #0071E3 · Personal #AF52DE)
            ├──► Roll the Dice → Pomodoro Timer → Confetti + Focus Rings + XP
            └──► Local Markdown Vault (.md) / Google→Outlook .ics Bridge
```

---

## 4. Design System Contract

- **Inspiration:** Apple.com / macOS / iOS restraint — clean whitespace, crisp hierarchy, zero clipart.
- **Palette:** Canvas `#FBFBFD`, Card `#FFFFFF`, Subtle `#F5F5F7`, Primary Ink `#1D1D1F`, Body `#424245`, Secondary `#6E6E73`, Tertiary `#86868B`, Work Blue `#0071E3`, Personal Purple `#AF52DE`, Focus Green `#34C759`, Capture Orange `#FF9500`, Urgent Red `#FF3B30`.
- **Drive Mode Exception:** Pure OLED `#000000` high-contrast surface for zero-glare hands-free visibility while driving.
- **Rules:** [`.agent/rules/design-system.md`](.agent/rules/design-system.md) and [`.agent/rules/ai-router-invariants.md`](.agent/rules/ai-router-invariants.md).

---

## 5. Quality Bar & Baseline Benchmarks

| Check | Command | Baseline |
| --- | --- | --- |
| Backend unit tests | `npm --prefix server test` | Passing |
| Frontend type-check & build | `npm --prefix app run build` | Passing (`tsc --noEmit && vite build`) |
| E2E Playwright smoke test | `node scripts/smoke_test.mjs` | `0` console errors, `0` page errors |
| Intent Classification Accuracy | `python3 evals/run_evals.py` | **96.0%** (24/25) |
| JSON Schema Validity Rate | `python3 evals/run_evals.py` | **100.0%** (25/25) |
| Chart / Mermaid Recall | `python3 evals/run_evals.py` | **100.0%** (5/5) |
| Due-Date Extraction Recall | `python3 evals/run_evals.py` | **100.0%** (7/7) |

---

## 6. Native App & Monetization Roadmap (Post-POC)

- **v2.1 (Live AI & Audio):** Whisper Tiny WASM offline transcription, multi-intent utterance splitting, Gemini vs Ollama eval matrix.
- **v2.2 (Native Mobile Wrapper):** Package via Capacitor / React Native for native iOS/Android alarms, Bluetooth car auto-launch, lock-screen voice widget, and push reminders.
- **v3.0 (Monetization & Growth):**
  - **Free Tier:** Local-first capture, unified graph, Roll the Dice, Focus Rings, `.md` & `.ics` export.
  - **Pro (`$6–$9/mo` or `$49` lifetime early-bird):** Cloud encrypted multi-device sync, live Google Workspace OAuth, automatic Sunday audio digest, semantic vector recall across years of recordings.
