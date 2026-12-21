# Current project state

Reviewed 20 December 2026 IST against [master 2cb3c7fd](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/commit/2cb3c7fd59f95fb25614d5ffbf43e8e6443e1162), recent Git history, current source/tests/workflows and [release evidence](RELEASE_CANDIDATE.md). This is a dated engineering checkpoint, not authority to deploy or access private records. Local checkout and host dashboard were not available; remote repository evidence and anonymous smoke were inspected. Revalidate before work.

## Vision and evolution

Independent, free-tier personal movie/TV tracking in the Taiyou ecosystem, with an attractive responsive catalogue, explicit personal progress and safe cloud synchronisation. Public source/shell, private owner data; no video hosting or playback. Shared Hub is navigation only, Novel Library a visual reference. Preserve stable identities, user-entered data, and intentional owner actions.

| Period / evidence | Evolution |
| --- | --- |
| November 2026 initial foundation | Fictional development catalogue, distinct movie/series validation and progress; staged private OAuth, D1 CAS, CSV/Excel and early encrypted offline vault. See dated historical reports and ADR-006/008. |
| Initial activation | Cloudflare Pages replaced demo hosting; D1 binding and OAuth callback compatibility corrected. Cloud-only direction retired durable offline access (ADR-009), TMDB enrichment transient (ADR-010). |
| PRs #10–26 | Editorial themes, discovery, cast and read-only season detail, links, tags, collections, notifications and owner/session hardening (ADR-011). |
| PRs #27–39 | Documentation reconciliation, bulk public metadata preparation, one-attempt login splash, shared-style scrollbar/header/footer, bounded catalogue index, guided workbook review/import progress, rewatch flag, Drama/language filters, continuous shelves and faster CAS saves. |
| PRs #40–43 | Opt-in 100-record D1 reads, optional expiring derived summary cache, watch-time analytics, Master Controls, compact chips and hero actions, single category navigation, prioritised covers and responsive thumbnails, day display with exact hours on hover/focus. |

## Feature maturity

Implemented means source exists; synthetic-verified means tests passed; deployed/anonymous-verified means exact release shell and anonymous boundary checked; owner-verified requires actual authorised end-to-end evidence. A gated feature is not live merely because code merged.

| Area | Current maturity and limits |
| --- | --- |
| Owner OAuth, D1 CAS, logout/revocation, conflict and recovery | Implemented, synthetic-verified; anonymous live boundary verified. Actual current owner sign-in, two-device sync and restore not independently verified. |
| Catalogue, Drama/Movies/TV Series, watchlist, history, tag/year/language/collection shelves, themes and detail UI | Implemented and synthetic-verified in deployed release; real device usability remains owner acceptance. No duplicate category buttons; scoped media type in More filters. |
| Rating, favourite, rewatch, notes, tags, collections, status and optional film viewing log | Implemented, revision-safe, synthetic-verified. No fabricated dates or watched episodes, no standalone empty/nested collections. |
| CSV/JSON/XLSX import, guided multi-sheet exact matching, bounded save progress and backup | Implemented and synthetic-verified; public bulk workflow only generates review artefacts, never writes D1. Actual private backup/restore remains unverified. |
| TMDB live discovery, details, cast, genres, poster proxy, cover priority | Implemented, synthetic-verified; real provider response, coverage and latency not certified. Manual fallback available. |
| Analytics | Implemented, synthetic-verified: known/estimated minutes from completed titles and explicit episodes; incomplete data flagged, no rewatch double count; days with hours/minutes tooltip. |
| Persistent D1 summary cache | Partial/gated: source/migration and synthetic warm-cache behaviour verified. No confirmed live migration/flag, retention clearance or purge process. No artwork bytes stored. |
| Durable offline vault, public demo and old activation workflows | Deprecated for production; legacy export recovery and development-only fictional demo retained. Historical workflows are not current release gates. |
| Regional providers, shared runtime/SSO, cross-media search and collections | Deferred/planned only; no implementation or adoption implied. |

## Architecture and operational entry points

React/TypeScript/Vite, Node 22+, Cloudflare Pages Git integration on master, same-origin Pages Functions, D1 TV_DB for owner records and session state, independent HF OAuth, TMDB fixed endpoints, allowlisted scenic images. No shared identity or runtime. [Architecture](ARCHITECTURE.md), [data contracts](DATA_CONTRACTS.md), [security](SECURITY.md) and [operations](OPERATIONS.md) specify boundaries, config names, migrations, recovery and deployment. [Testing](TESTING.md) describes Vitest/SQLite and Playwright, locked dependencies and bundle budgets; [user guide](PRIVATE_CATALOGUE.md) describes routes and controls.

## Priorities and coordination

[Roadmap](ROADMAP.md) owns outstanding work; [release evidence](RELEASE_CANDIDATE.md) owns run IDs and historical failures. Actual owner acceptance and measured cover latency, compliant gated metadata caching, recovery/edge controls and safe CI housekeeping are priorities. Keep free-tier operation, do not copy personal records or credentials into source or coordination. The [Engineering Control Centre](https://github.com/AdityaSreevatsaK/Engineering-Control-Centre) is the private coordination plane; update relevant non-sensitive records after material changes via its PR/CI process. Source remains authoritative. See [AGENTS.md](../AGENTS.md).

Actions storage policy and inventory are maintained separately in [Actions housekeeping](ACTIONS_HOUSEKEEPING.md). Retired initial workflow definitions are not current release gates; retain source scripts and historical evidence. Recheck CI and host evidence before declaring any housekeeping release deployed.
