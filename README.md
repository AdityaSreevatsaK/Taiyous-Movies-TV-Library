# Taiyou's Movies & TV Library

A private, personal film and television tracker with a cinematic, responsive catalogue. The public website serves an application shell; only the configured owner can access the library.

**[Open the library](https://taiyous-movies-tv-library.pages.dev/)** · [User guide](docs/PRIVATE_CATALOGUE.md) · [Documentation index](docs/README.md) · [Release evidence](docs/RELEASE_CANDIDATE.md)

## Features

- Poster-first library, overview, Drama, Movies, TV Series, watchlist, viewing history, collections and Master Controls (Analytics and Library management).
- TMDB discovery across movies and series, manual additions and explicit linking of existing titles. A confirmation dialog accepts status, rating (1–10), favourite and notes; Skip & add uses defaults.
- Full-width scenic title banners, synopsis, runtime, cast links to external TMDB filmographies, and read-only season/episode counts. Existing legacy episode tracking data remains preserved, not exposed as an episode checklist.
- Personal tags and genres in one alphabetical linked list; collection creation with a first title, searchable membership picker and linked collection shelves.
- Stable direct URLs, browser history, refresh and same-tab sign-in return; four themes: Charcoal (default), Plum, Sage and Sepia, with a compact two-click theme palette, theme-aware native glowing scroll spine and a no-referrer footer link back to Taiyou Hub.
- Revision-guarded cloud synchronisation, floating confirmations, conflict review, CSV/XLSX and JSON import preview, guided multi-sheet legacy spreadsheet extraction and TMDB matching, backup export and optional legacy vault recovery.
- Independent Hugging Face owner authentication, signed eight-hour sessions, all-device revocation and security-checked releases.

## Architecture and privacy

React 18, TypeScript and Vite on Cloudflare Pages; same-origin Pages Functions; Cloudflare D1 is the sole durable store for new personal records. Full TMDB details and artwork bytes remain transient. The optional, separately gated D1 cache retains only expiring catalogue summaries (including aggregate runtime and episode count); production activation is not verified; the browser reads them before fetching missing summaries. Provider identifiers and owner-entered fields remain in personal records. See [ADR-012](docs/adr/012-expiring-provider-summary-cache.md). The browser keeps current records and unsaved edits in memory. The device-local theme and temporary same-tab return route are not catalogue storage. No video hosting, streaming, public catalogue, shared OAuth session or runtime dependency on sibling libraries. See [architecture](docs/ARCHITECTURE.md), [data contracts](docs/DATA_CONTRACTS.md), [security](docs/SECURITY.md) and [operations](docs/OPERATIONS.md).

## Local development

Requires Node.js 22+ and npm. Synthetic tests need no provider credentials.

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run check:bundle
node scripts/check-cloudflare-build.mjs
npx playwright install chromium firefox webkit
npm run test:e2e
npx playwright test --config=playwright.private.config.ts
npx playwright test --config=playwright.scroll-spine.config.ts
npm run dev
```

Vite serves the fictional seven-title development fixture at `/__demo` only. The root requires the private API; production builds exclude the demo. Do not add credentials or actual personal records to fixtures.

## Repository layout

| Path | Responsibility |
| --- | --- |
| `src/domain/` | Distinct film and TV types, strict v1 nested validation and progress helpers |
| `src/private/` | Production UI, routes, records v2, sync, provider adapters, server and authentication |
| `functions/api/private/[[route]].ts` | Same-origin Cloudflare Functions entry |
| `migrations/` | D1 schema definitions; not commands to rerun on the existing database |
| `public/` | Security headers, approved branding and retired service-worker compatibility asset |
| `tests/`, `tests-private/` | Synthetic browser regression suites |
| `scripts/`, `.github/workflows/` | Validation, bundle budgets and deployment smoke checks |
| `docs/` | Current contracts, decisions, user guide, operations and historical evidence |

## Deployment and contribution

Production: Cloudflare Pages Git integration, `master`, Node 22, `npm run build`, output `dist`. Merge only a reviewed passing revision; deployment verification is a separate gate. See [operations](docs/OPERATIONS.md) for binding names, recovery and operator actions. Read [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md) before changing code. Never publish credentials, private viewing data or unlicensed media.

## Status

See [current project state](docs/CURRENT_STATE.md) for feature maturity, history and priorities, and [release evidence](docs/RELEASE_CANDIDATE.md) for the verified PR #43 baseline (20 December 2026 IST). Synthetic CI and anonymous production smoke passed; real authenticated provider performance, backup/restore and account-level controls remain separate acceptance. No final v1.0 certification is claimed.

For large title lists, see [bulk research and import](docs/BULK_IMPORT.md). The manual workflow prepares a reviewable file, not a direct database write. Startup reuses the active owner session or attempts HF OAuth once, with a themed loading screen and manual fallback.

Browser tabs use a transparent theme-aware Taiyou Sun and compact `TMTVL - Home Page`, `TMTVL - [Movie or Series Name]`, and section labels. Details remains the fallback before authentication/loading.

Imports show verified save progress and use bounded concurrent writes. Personal annotations include an optional Worth a rewatch flag, independent of favourites and ratings.
