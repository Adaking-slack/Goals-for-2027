# LifeOS

A personal all-in-one productivity and life management dashboard built as an installable, offline-capable **Progressive Web App (PWA)**.

## Current Stage: Foundational Shell

This repository currently contains only the foundational PWA shell and architecture—no module features have been built yet. Each section is intentionally a placeholder until its purpose, subsections, data model, and UI are reviewed and approved.

### What Is Included
- **Installable PWA foundation:** Valid web app manifest, standard + maskable PNG icons, Apple touch icon, service worker (`vite-plugin-pwa` + Workbox), offline app-shell caching, self-hosted variable Inter font, and polite update/offline prompts.
- **Responsive navigation shell:** Collapsible sidebar on desktop, bottom tab bar + **More** drawer on mobile with safe-area support, and skip-to-content link.
- **Warm, calm design system:** Semantic color tokens supporting both light and dark modes with zero-flash startup.
- **Local-first storage layer:** IndexedDB powered by Dexie (`src/db/database.ts`) behind a repository layer so cloud sync (e.g., Supabase) can be introduced later without rewriting modules.
- **Settings baseline:** Theme switching, install/offline status, IndexedDB statistics, and JSON backup export/import with confirmation.

## Project Structure

```text
src/
├── app/               # App shell, navigation registry, and routes
├── components/        # Reusable shell and design-system components
├── db/                # Dexie database setup, repositories, and JSON backup utilities
├── hooks/             # Theme and PWA status hooks
├── lib/               # Shared helpers (theme application)
├── modules/           # Independent feature modules (built one at a time)
│   ├── dashboard/     # Central overview shell
│   └── settings/      # Appearance, backups, and PWA status
└── styles/            # Design tokens, Tailwind setup, and base styles
```

## Development Workflow

```bash
npm install
npm run dev
```

For a production build and local preview of the installable PWA:

```bash
npm run build
npm run preview
```

To regenerate the PNG icons in `public/` from `scripts/generate-icons.mjs`:

```bash
node scripts/generate-icons.mjs
```

> **Note for OneDrive folders:** Installing `node_modules` inside a OneDrive-synced folder can be slower than usual. If you ever notice syncing lag, consider excluding `node_modules` from OneDrive or keeping your working clone outside OneDrive.
