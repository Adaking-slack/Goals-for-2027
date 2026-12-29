# LifeOS Design System

This document captures the visual, motion, mobile-native, and library standards for **LifeOS**, combining our warm minimal palette with Emil Kowalski's design engineering principles (`emilkowalski/skills`). Follow these rules across every module we build.

---

## 1. Visual Direction & Color System

- **Aesthetic:** Sunlit cerulean sky, cotton-candy blush clouds, pale sun halo, and soft meadow horizon with **frosted glass** floating surfaces (`.float-surface`, `.card-surface`, `.glass-header`). Dark mode shifts to a calm twilight indigo sky with rose-lavender clouds and smoked glass panels.
- **Backdrop implementation:** Pixel-matched illustrated park wallpapers (`public/backgrounds/park-day.jpg` and `public/backgrounds/park-night.jpg`, precached for offline PWA use) rendered via fixed `body::before` (`cover`, `center bottom`) with soft top-edge veil (`body::after`).
- **Glass hierarchy (Apple Design principle):** Stronger blur and deeper shadow on floating structural chrome (`blur(24px) saturate(185%)` on `.float-surface`), lighter feel on cards (`blur(20px) saturate(180%)`), inner top specular highlight (`inset 0 1px 0`), and opaque `@supports not (backdrop-filter: blur(1px))` fallback. Avoid nesting thin translucent panes that collapse legibility.
- **Switching mechanism:** `.dark` class on `<html>` only (set pre-paint in `index.html` to prevent flashes). Theme flips suppress transitions for one frame via `src/lib/theme.ts`.
- **Semantic tokens only:** Components consume role tokens (`bg-surface`, `bg-subtle`, `text-primary`, `text-secondary`, `text-muted`, `accent`, `accent-soft`, `accent-text`, `warning-*`, `danger-*`, `success-*`) defined in `src/styles/index.css`. Never apply raw hex colors in components.
- **Contrast floor:** Keep every rendered text/background pair at **≥ 4.5:1** (WCAG AA) over worst-case blurred sky/cloud/meadow composites in both light and dark modes. Never convey status by color alone — pair color with an icon or label.

---

## 2. Typography & Copy

- **Font:** Self-hosted variable **Inter** (`@fontsource-variable/inter`) precached for offline PWA use.
- **Hierarchy:** Tight tracking (`-0.02em` / `tracking-tight`) on large headings; `max-w-[65ch]` on body prose; `text-balance` on headings; `text-pretty` on descriptions.
- **Changing numbers:** Apply `tabular-nums` (`font-variant-numeric: tabular-nums`) to counters, stats, progress percentages, timers, and financial figures.
- **Inputs on mobile:** Minimum `16px` (`text-base`) on `<input>`, `<select>`, and `<textarea>` so iOS Safari never zooms the page.
- **Pluralization & dates:** Use `Intl.PluralRules` (or explicit singular/plural templates) for counts. Switch relative timestamps to absolute dates after a week.
- **Tone & buttons:** Sentence case, plain language, verb-first action buttons (`Save goal`, `Restore backup`, `Cancel`).

---

## 3. Motion Tokens & Rules

### Semantic Easing Tokens (`src/styles/index.css`)
```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);      /* enter/exit & UI responses */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);  /* on-screen movement / morph */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);   /* iOS-like sheets & drawers */
```

### Gate Before Adding Any Animation
1. **Frequency check:**
   - `100+ times/day` (keyboard shortcuts, command menu toggle): **no animation.**
   - `Tens of times/day` (hover, list selection): near-imperceptible (`≤ 150ms`) or none.
   - `Occasional` (modals, drawers, toasts): standard animation.
   - `Rare / first-time` (onboarding, completed milestones): delight budget lives here.
2. **Named purpose:** *Feedback*, *Spatial consistency*, *State indication*, *Preventing a jarring change*, *Explanation*, or *Delight* (rare only).
3. **Cheapest tool:** CSS transition → `@starting-style` → CSS animation → WAAPI → `motion`.

### Durations & Physics
| Interaction | Duration / Curve |
| :--- | :--- |
| Button / card press (`.pressable`) | `150ms` `var(--ease-out)` with `scale: 0.97` |
| Tooltips & small popovers | `125–200ms` `var(--ease-out)` |
| Dropdowns & selects | `150–250ms` `var(--ease-out)` |
| Modals, drawers & bottom sheets | `200–500ms` (`var(--ease-drawer)` for sheets) |
| Toasts (Sonner) | `400ms` default (`200–250ms` for frequent saves) |
| Interruptible springs (gestures) | `{ type: "spring", duration: 0.5, bounce: 0.2 }` (keep bounce low on productivity views) |

### Hard Rules
- Never use `transition: all` — list exact properties.
- Never use `ease-in` on UI entrances or exits.
- Never animate from `scale(0)` — start from `scale(0.9–0.97)` with `opacity: 0`.
- Set `transform-origin` to the trigger (`var(--transform-origin)` in Base UI) for popovers/dropdowns/tooltips; modals remain centered.
- Prefer `transform` and `opacity` (exceptions: `clip-path`, accordion `height`, short `blur()` under `20px`).
- Use CSS transitions (not keyframes) for rapidly triggered or interruptible UI.
- Always ship `prefers-reduced-motion` support (fewer and gentler — opacity fade rather than positional movement).
- Gate hover motion with `@media (hover: hover) and (pointer: fine)` (Tailwind v4's `hover:` variant handles hover gating).
- Use `will-change: transform` only after observing stutter, never preemptively.
- Use `shrink-0` on icons and avatars so flex containers never distort them.
- Virtualize large lists rather than rendering hundreds/thousands of rows directly.

---

## 4. Mobile-Native PWA Rules

- **Viewport & safe areas:** `viewport-fit=cover` in `index.html`, `100dvh` for the app shell, `env(safe-area-inset-*)` on headers, drawers, and bottom navigation. Never disable zoom (`user-scalable=no` / `maximum-scale=1`).
- **Status bar:** Dual `theme-color` meta tags matching light (`#2160bd`) and dark (`#0c1836`) sky tops.
- **Tap feel:** `.pressable` applies `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation`, and `user-select: none` alongside `:active` press feedback. Never apply `user-select: none` to body text or inputs.
- **Overscroll:** `overscroll-behavior: none` on `html, body` prevents accidental pull-to-refresh hijacking scroll in installed standalone mode; `overscroll-behavior: contain` on drawers/modals.
- **Real hardware testing:** Browser device emulation does not reproduce sticky hover, tap delay, rubber-banding, safe areas, or mobile keyboards. Verify each completed module on a real phone.

---

## 5. Curated Library Stack

Pick from this list as modules need new capabilities (do not hand-roll dialogs, drawers, toasts, or drag-and-drop):

| Need | Library |
| :--- | :--- |
| Dialogs, popovers, selects, menus | `base-ui` |
| Mobile bottom sheets / drawers | `Base UI Drawer` |
| Toasts & save notifications | `Sonner` |
| Command palette / quick capture (`⌘K`) | `cmdk` |
| Animated numbers (income, goal metrics) | `NumberFlow` |
| Charts (finance, content performance) | `recharts` |
| Drag and drop (tasks, content calendar) | `dnd kit` |
| Long list / log virtualization | `Virtuoso` |
| Shared cross-module state | `zustand` |
| Conditional classes / typed variants | `clsx` + `cva` |
| Springs, layout & exit animations | `motion` (only when CSS isn't enough) |

---

## 6. Verification Checklist Per Module

Before marking any module complete:
1. `npm run build` passes with zero TypeScript errors.
2. Empty, populated, error, and narrow (`320px`) states are handled cleanly.
3. Worst-case data tested (long titles, zero items, huge numbers, unbreakable strings).
4. Keyboard navigation, visible focus rings, and accessible names verified.
5. Light and dark modes checked against contrast floors.
6. Desktop and mobile layouts verified (plus real-phone check when installed as a PWA).
