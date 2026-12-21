# Rule: Apple-Inspired Minimalist Design System

Applies to all files under `app/`.

## Visual Principles
- Follow Apple.com / macOS / iOS restraint: generous whitespace, calm hierarchy, disciplined surface contrast, zero clipart, zero heavy background textures or noisy neon glows.
- Prefer clarity over decoration — if an element does not serve comprehension or action, remove it.

## Canonical Tokens (`app/tailwind.config.js`)
- **Canvas:** `#FBFBFD` (`bg-canvas`)
- **Primary Card Surface:** `#FFFFFF` (`bg-surface`, `apple-card`)
- **Secondary / Pill Surface:** `#F5F5F7` (`bg-subtle`)
- **Ink:** Primary `#1D1D1F`, Body `#424245`, Secondary `#6E6E73`, Tertiary `#86868B`
- **Primary Action:** `#0071E3` (`hover: #0077ED`)
- **Semantic Intent Dots:** Idea `#FF9500`, Reminder `#FF3B30`, Note `#5856D6`, Chart `#0071E3`, Spec `#AF52DE`, Success `#34C759`
- **Font Stack:** Native SF Pro system stack (`-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", Inter, sans-serif`). Do not import decorative display fonts without explicit user approval.

## Component Conventions
- Cards: `rounded-[24px]`, crisp `border-black/[0.06]`, subtle diffused shadow (`0 2px 20px rgba(0,0,0,0.03)` → `0 12px 36px rgba(0,0,0,0.07)` on hover), generous padding (`p-6 sm:p-7`).
- Controls & Filters: `rounded-full` pills; segmented controls use a `#F5F5F7` track with a white `layoutId` sliding pill.
- Native `<select>` elements must use `appearance-none` with a neatly positioned chevron icon (`ChevronDown`).
- Charts (Recharts & Mermaid): Light, airy neutral palettes with subtle `#E5E5EA` gridlines, `#86868B` labels, `#0071E3` primary series, and frosted white tooltips.
- Toasts: Centered Dynamic Island dark pill (`bg-[#1D1D1F] text-white rounded-full`) wrapped in a fixed flex centering container.

## Verification
- After any visual change, run `npm --prefix app run build` + `node scripts/smoke_test.mjs` and inspect all 3 screenshots in `docs/screenshots/`.
