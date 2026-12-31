# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Layout

The actual app lives in `fairy-shop/`. The repo root also holds `images/` (build SVGs and gallery source) and `other/` (standalone HTML reference docs and reference images, not part of the app build). Run all commands below from `fairy-shop/`.

## Common Commands

```bash
npm run dev              # Vite dev server at localhost:5173 (base "/")
npm run build            # Production build (base "/fairy/" for GitHub Pages)
npm run lint             # ESLint over the project
npm run preview          # Preview production build
npm run update-gallery   # Regenerate src/galleryManifest.json from public/gallery/
npm run compress-shop    # Shrink shop images and rebuild the grid's small copies
npm run deploy           # Build + publish dist/ via gh-pages
```

There is no test runner configured.

## Architecture

### Routing & shell
[src/App.jsx](fairy-shop/src/App.jsx) is the single shell. It uses `react-router-dom` with a hardcoded `pathToTab` / `tabToPath` map (`/`, `/shop`, `/links`, `/gallery`, `/build`, `/customs`) — when adding a route you must update **both** maps and the `<Routes>` block, or `activeTab` will fall back to `home`. Page transitions are wrapped in `framer-motion`'s `AnimatePresence` keyed by `location.pathname`.

The build page renders `BuildYourOwnV2` (not `BuildYourOwn` — V1 is kept around but unrouted). The build page suppresses `CursorSparkles` and is the only page that mounts `MobileNavigationMenu`.

### Theming
[src/themes.js](fairy-shop/src/themes.js) exports a `themes` object plus an `applyTheme` helper that writes CSS custom properties to `:root`. Components consume theme values both via the `currentTheme` prop (passed down from `App`) and via the CSS variables (used by Tailwind classes / inline `var(--...)` styles). Adding a new theme requires keeping the same color/font/emoji/decorations shape so `applyTheme` doesn't leave stale variables.

The accessible-fonts toggle adds a `accessible-fonts` class on `<body>` and persists to `localStorage`. Theme choice also persists to `localStorage` under the `fairy-theme` key (stored by `currentTheme.id`); `App.jsx` restores it on load, falling back to `DEFAULT_THEME` (top of `themes.js`) if the key is missing or names an unknown theme.

### Motion
Looping animations are CSS classes in the Motion section of [index.css](fairy-shop/src/index.css) (`floaty`, `rise-in`, `fade-in`, `soft-hover`). They only change transform and opacity, so the browser can run them off the main thread. Don't loop with framer-motion, `background-position`, or SVG `<animate>` tags: one of those running forces every other animation back onto the main thread. Page titles fade in by letter through `TextReveal`, and `body.reduce-motion` turns all of it off.

### Asset paths (GitHub Pages base path)
[vite.config.js](fairy-shop/vite.config.js) sets `base: '/fairy/'` in production. **Always** route public-folder asset URLs through `getAssetPath()` from [src/utils/assetPath.js](fairy-shop/src/utils/assetPath.js) — it prepends `import.meta.env.BASE_URL`. Hardcoding `/foo.png` will 404 on the deployed site. This applies to every SVG/image/audio path referenced from JS (the build page references hundreds of SVGs this way).

[index.html](fairy-shop/index.html) contains a GitHub Pages SPA redirect shim that rewrites `?/path` query strings back into real paths — paired with `public/404.html` it lets deep links work on GitHub Pages.

### Gallery manifest pipeline
Gallery images are dropped into `public/gallery/<category>/` (categories listed in [scripts/generateGalleryManifest.js](fairy-shop/scripts/generateGalleryManifest.js)). Running `npm run update-gallery` scans those folders and writes `src/galleryManifest.json`, which `Gallery.jsx` imports at build time. After adding/removing images you must re-run the script and commit the regenerated manifest — the app does not read the filesystem at runtime.

Sort order in the manifest: files starting with `preview` come first; `traditional works` sorts by filename desc; everything else sorts by mtime desc.

Several photos of one piece share a grid spot, grouped by [galleryPieces.js](fairy-shop/src/utils/galleryPieces.js). Files named `<name>`, `<name>-2`, and `<name>-3` group on their own. Photos that kept their camera names are listed by hand in `SAME_PIECE` there, cover photo first.

Note the category-name mismatch: [src/galleryData.js](fairy-shop/src/galleryData.js) declares folder `cards & sketches` but the script and actual folder use `cards-and-sketches`. If you touch gallery code, double-check which is authoritative for the path you're rendering.

### Shop images
Run `npm run compress-shop` after changing anything in `public/shop/`. It shrinks new originals, makes the small WebP copies the grid shows (`public/shop/small/`), and lists every product's images in `src/shopImages.json`. The lightbox uses the full-size files. A product missing from the list still shows up, because [useProductImages.js](fairy-shop/src/hooks/useProductImages.js) looks its images up by name.

### Build-Your-Own designer
[src/pages/BuildYourOwnV2.jsx](fairy-shop/src/pages/BuildYourOwnV2.jsx) (~3k lines) is the plushie designer. It uses `react-konva` (`Stage` / `Layer` / `KonvaImage` / `Transformer`) with SVG body+part assets loaded from `public/build-svgs/` via `useImage`. Mobile UI is split out under [src/components/mobile/](fairy-shop/src/components/mobile/) (bottom sheet + per-tab content). Convention for part assets: previews use the v1 SVG, canvas uses the `*2.svg` variant — don't unify these without checking which the part picker vs. the canvas expects.

### Customs form and design contest
`/customs` opens from the Customs Form card on the Links page and has no nav tab; `App.jsx` highlights Links while it's open. [useCustomsForm.js](fairy-shop/src/hooks/useCustomsForm.js) holds the logic for both the standard and pixel pages. The Build page passes a finished creature to it through [customsHandoff.js](fairy-shop/src/utils/customsHandoff.js). A request holds up to 5 creatures. Each picture is tied to one by `creatureId`, and a design also carries the Build page state needed to reopen it. Text answers are saved to `localStorage`, and pictures to IndexedDB.

The backend is Google Apps Script: [apps-script/Code.gs](fairy-shop/apps-script/Code.gs) is the source, pasted into the script editor by hand (steps in the README there). A request is one Sheet row, with several creatures' answers numbered inside each cell. The script writes columns by position and `setup()` doesn't change existing tabs, so adding or moving a field means editing the live Sheet too. Dropdown values and limits exist in both `Code.gs` and [customsConfig.js](fairy-shop/src/customsConfig.js), so change them together. Confirmation emails match the visitor's site theme: a new theme in `themes.js` also needs an entry in `EMAIL_THEMES` in `Code.gs` and a heading picture in `public/email/`. The account that deploys the script sends the emails and owns the Sheet, and the `RUN_AS` script property stops `setup()` from running as anyone else. Set `VITE_CUSTOMS_ENDPOINT` to use a test backend.

The contest on the Build page opens and closes from the Settings tab of the Google Sheet. `CONTEST_ENABLED` in [contestConfig.js](fairy-shop/src/contestConfig.js) stops the site from checking at all.

### Analytics
GA4 is loaded inline in `index.html`; [src/utils/analytics.js](fairy-shop/src/utils/analytics.js) wraps `gtag` with `trackEvent`/`trackPageView`/`trackTiming` (no-ops if `gtag` is missing). `App.jsx` already tracks page views, page time, and session duration — don't re-instrument those.

## Conventions

- React 19 + Vite 7. JSX-only (no TypeScript), ESM modules.
- Tailwind v3 with `@tailwindcss/forms`; theme colors are CSS variables, not Tailwind theme extensions.
- Pages and components are named exports — `import { Home } from './pages/Home'`, not default.
- Page components receive `currentTheme` as a prop; consume theme values from there or from CSS variables.

## Workflow

The repo-level `.claude/CLAUDE.md` (one directory up) defines the design-and-build subagent loop (`code-reviewer` → `qa` → fix → ship). It applies here too.

## Other notes
- Always ask the user clarifying questions when needed or helpful
- Agent instructions (subagents, design/build workflow) are in the parent `.claude/CLAUDE.md` — not repeated here
