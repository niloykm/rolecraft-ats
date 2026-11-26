# RoleCraft ATS — Design System & Engineering Standards

Adapted from global UI/UX standards for an editorial, evidence-first career and ATS alignment workspace.

## 1. Domain Classification & Reference Posture
- **Domain:** Developer Career Evidence Graph, Job Discovery & ATS Resume Tailoring Studio.
- **Posture:** Editorial precision meets technical ledger — crisp hairline borders, warm paper surfaces, high-contrast tabular numbers for fit scores and keyword coverage, and zero decorative clutter so users can verify grounded resume claims at a glance.

## 2. 60-30-10 Color Palette (WCAG AA >= 4.5:1)
- **60% Dominant Surfaces:**
  - `--bg-canvas`: `#FAF9F6` (warm paper canvas)
  - `--bg-surface`: `#FFFFFF` (primary cards, resume preview sheets, editors)
- **30% Structural Surfaces & Borders:**
  - `--bg-subtle`: `#F2F0EB` (secondary wells, segmented control tracks, table headers)
  - `--border-subtle`: `#E4E0D8` (hairline borders)
  - `--border-strong`: `#CFC9BC` (hover / active frame borders)
  - `--text-primary`: `#17191C` (> 16:1 on `#FAF9F6`)
  - `--text-secondary`: `#4B525C` (> 7.3:1 on `#FAF9F6`)
  - `--text-muted`: `#5E6570` (> 5.4:1 on `#FAF9F6`)
- **10% Single Primary Accent + Semantic States:**
  - `--accent-primary`: `#0F5C4D` (deep forest-teal, > 7.6:1 white text contrast)
  - `--accent-hover`: `#0B473B`
  - `--accent-soft`: `#E8F3F0`
  - `--success`: `#156B45` / `--success-bg`: `#E8F5EE`
  - `--warning`: `#9A5508` / `--warning-bg`: `#FEF4E6`
  - `--danger`: `#B42318` / `--danger-bg`: `#FDECEC`

## 3. Typography & Layout Rhythm
- **Font Pairing:** `Plus Jakarta Sans` (UI, headings, prose) + `JetBrains Mono` (code, skills tags, LaTeX/Markdown preview, tabular scores).
- **Numerical Discipline:** All fit scores, ATS readiness percentages, repo counts, star counts, and saved version timestamps use `tabular-nums`.
- **Spacing & Radii:** Strict 4px/8px grid (`4, 8, 12, 16, 24, 32, 48px`) with consistent `8px` (`rounded-lg`) and `12px` (`rounded-xl`) border radii.
- **Icons:** `lucide-react` consistently across navigation, actions, status indicators, and accordions.

## 4. Motion & Transition Architecture
- Root wrapped in `<MotionConfig reducedMotion="user">` paired with `@media (prefers-reduced-motion: reduce)` CSS rules.
- Route transitions via `src/app/template.tsx` keyed by `usePathname()` (`y: 14 -> 0`, `opacity: 0 -> 1`, `300ms`, `ease: [0.22, 1, 0.36, 1]`).
- Top scroll-progress indicator (`useScroll` + `useSpring`) on multi-section pages.
- Shared-element active indicators (`layoutId`) and `<AnimatePresence mode="wait">` on all tab bars, segmented controls, and mode switchers (`stiffness: 400, damping: 31`).
- Smooth 240ms accordions with animated chevrons (`ChevronDown`).
- Scroll-reveal cards using `viewport={{ once: true, amount: "some" }}` and `overflow-x: clip` (never `overflow: hidden` on scroll ancestors).

## 5. Strict Anti-Slop Guardrails
- No purple/blue mesh gradients, glowing neon borders, floating abstract blobs, or gratuitous glassmorphism.
- No emojis in UI headings, navigation items, or buttons.
- No `"Lorem ipsum"`, fake placeholder personas, or fabricated metrics.
- Browser verification required at `1440x900` and `390x844` with zero console/hydration errors and zero horizontal overflow.
