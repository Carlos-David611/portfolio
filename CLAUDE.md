# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

Personal portfolio of Carlos David (UX/UI designer) in Next.js 16 (App Router, Turbopack, React 19), in four languages: it, en, de, es. Deployed on Vercel from `main` (https://carlos-david-portfolio.vercel.app).

## Commands

```bash
npm run dev                  # dev server on http://localhost:3000
npm run build                # runs the translation check first (scripts/lingue.mjs --build), then next build
npm run lingue               # translation check only
npm run lingue -- --conferma # accept translations flagged as stale (Italian changed, translation didn't)
npm start                    # serve the production build
```

There are no tests and no linter. Verify changes with `npm run build`. To judge real speed or behaviour, use a production build (`npm run build && npm start`): dev mode compiles each route on its first request, taking several seconds.

## Conventions

- All identifiers, comments, file names, CSS classes and commit messages are in **Italian**. Keep new code consistent: `aperto`, `lingua`, `percorso`, `vetro-neon`, and so on.
- Comments explain *why* in plain language for the site owner, who is not a developer. Don't add comments that merely restate the code.
- The site owner pushes directly to `main`.

## Architecture

### Languages and routing (`src/gestione-lingua/`)
- Every page lives under `src/app/[lingua]/`, and `generateStaticParams` prerenders all four languages.
- Italian (`LINGUA_BASE`) has **no URL prefix**. In `next.config.mjs`:
  - rewrites map `/` and `/progetti` to `/it`, `/it/progetti` and so on;
  - redirects send `/it/...` back to the unprefixed URL.
  - New top-level pages must be added to that rewrite regex as well as to `PAGINE` in `config.js`.
- `config.js` holds `LINGUE`, `PAGINE` and `SITO`. Use `percorso(lingua, pagina)` for every internal link; never hand-build paths.
- On the server:
  - `server.js` reads the language through `next/root-params` (`leggiLingua()`);
  - pages call `leggiLinguaPagina()`, which 404s on an invalid language;
  - both return `t()` for UI strings and `dati()`, which picks the language out of data objects.
- On the client, `useLingua()` gives `{ lingua, t }`. The layout sends only the sections listed in `SEZIONI_BROWSER` to the browser. If a client component needs a new text section, add it there.
- UI strings live in `testi/{it,en,de,es}.json` and are keyed `sezione.nome`. `{segnaposto}` placeholders are filled by `t(key, values)`.
- Content lives in `src/data/*.js`. Translatable fields are written as `{ it, en, de, es }` objects, which `scegliLingua` resolves recursively.
- `scripts/lingue.mjs` fails the build on missing keys, misspelled keys used in code, or mismatched placeholders.
  - It stores per-text fingerprints in `src/gestione-lingua/stato.json`, which updates itself and must be committed.
  - Data items are identified by `slug ?? anteprima ?? azienda+inizio ?? nome`, so keep those fields stable.
- Pages get their SEO from `metadati(pagina)` in `seo.js`: canonical URL, hreflang alternates and Open Graph.

### Layout and theme
- `src/app/[lingua]/layout.js` renders `Sfondo` (the animated background), `Navbar`, `<main className="contenuto">`, `Footer` and `VetroNeon`.
- Two inline scripts in `<head>`, both through `ScriptIniziale`:
  - one restores the saved theme (`data-tema="giorno"` on `<html>`, night is the default) before paint;
  - on Italian pages, the other redirects to the last language the visitor chose.
- Global styles are in `globals.css`, plus `vetro-neon.css`. Components use CSS Modules, and day-theme overrides are written as `:global(:root[data-tema="giorno"]) .x`.
- Config flags `cacheComponents`, `partialPrefetching` and `reactCompiler` are enabled. Don't add manual `useMemo` or `useCallback` for performance.

### Notable effects
- **Vetro neon.** Glass buttons with a neon glow that follows the pointer. Add the class `vetro-neon` and optionally:
  - `vetro-neon-latente`: glass appears only near the cursor;
  - `vetro-neon-piena`: full fill.
  - The global `VetroNeon.js` listener writes the registered custom properties `--vicino`, `--mx` and `--my` onto every `.vetro-neon` element.
  - On touch devices it briefly delays link navigation so the "lift" animation is visible.
- **Navbar.**
  - On desktop it is a `1fr auto 1fr` grid, and the nav uses `display: contents` so the link groups sit either side of the eyes (`OcchiNavbar`).
  - At ≤959px (`MENU_BURGER`) it turns into a burger panel.
  - The glass layer is a separate `.vetro` span, because nested `backdrop-filter` doesn't work.
- **Certifications gallery** (`GalleriaCertificazioni.js`). A Three.js scene loaded lazily via `import("./three-galleria")` during idle time, or when the visitor hovers the nav link. It falls back to plain cards when WebGL is unavailable. Keep `three` imports confined to `three-galleria.js`, so Three.js only loads when the gallery is used.
- **Cursor.** The cursor is a single custom hand (`--mano` in `globals.css`) everywhere. Don't add per-component `cursor` declarations.
- Heavy or animated extras load on idle: the menu background, the badge background, and the video, which loads when near the viewport. Keep new decorative work off the critical path.
