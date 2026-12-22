# Changelog

This is a milestone ledger, not a claim of formal semantic releases. PRs and workflow evidence remain authoritative. Package version remains 0.0.0; v1.0 final awaits owner acceptance.

## Unreleased: draft safety and sign-in errors

- Keep unsaved form text in memory across other saves, navigation and the privacy lock, for the same account only. Require a choice when the saved value changed meanwhile. No browser storage or record contract changes.
- Show a plain message and Try again after a failed or cancelled sign-in instead of raw JSON. State, PKCE, owner checks and API responses are unchanged.
- Stop persisting checkout credentials in the remaining read-only CI and live smoke jobs.

## Unreleased: documentation reconciliation

- Reconcile project state, release evidence, agent entry and canonical contracts through PR #43; establish ongoing scoped Control Centre synchronisation and evidence-based maintenance. No runtime changes.

## Watch-time display in days (PR #43)

- Display watch-time totals in 24-hour days with exact hours and minutes on hover or focus. Preserve underlying minute totals and incomplete-data counts.

## Prioritised cover loading (PR #42)

- Prioritise the open title and visible shelf order for bounded metadata loading; publish a six-key initial cold batch before background batches. Eager first-row covers, responsive w185/w342 thumbnails, cached-summary detail poster fallback and unchanged authenticated no-store image proxy.

## Compact title controls and single category navigation (PR #41)

- Remove repeated Drama, TV Series and Movies buttons from all shelves; retain scoped media filtering in More filters.
- Join personal tag removal to its tag chip and tighten the card spacing. Stack favourite, collection action and memberships in a dedicated wide-screen hero column or a narrow-screen top row; keep links, focus and saved data unchanged.

## Compact catalogue startup and optional metadata cache (PR #40)

- Opt into 100-row, byte-bounded D1 reads without changing the personal-record schema or CAS.
- Add a separate, gated 30-day provider summary cache, cache-only bulk reads, automatic missing-title backfill and explicit refresh/progress. Production activation requires provider retention clearance and migration 0003.

## Compact catalogue filters and drama statistics (PR #39)

- Link release years and original languages to matching catalogue shelves; keep release years transient when provider-sourced. Compact the cast header, order Specials last, suppress unsolicited tag suggestions, consolidate collection controls in the hero and move comments above metadata editing.

- Avoid full-catalogue downloads for clean existing personal edits; save directly with authenticated revision-checked acknowledgements. Make routine clean reads non-blocking, parallelise pending recovery writes and avoid redundant verification downloads for fully acknowledged initial imports.

- Separate completed drama and TV-series counts on Overview and Statistics. Remove redundant category controls on dedicated shelves, show compact search/language/status controls, and group optional filters in their own responsive panel.

## Drama, languages and continuous shelves (PR #38)

- Delete named collections from the directory after confirmation, retaining all titles and unrelated personal information; recheck cloud state and use revision-checked membership edits.

- Collapse cast by default for Drama titles, with an explicit expand/collapse control.

- Add Drama navigation, three media category controls, original language in Details and full-catalogue language filtering. Scan linked metadata once per unlocked session in bounded batches; render all matching titles in a continuous lazy-image grid without pagination. Keep owner-editable drama classification and stable movie/TV identity.

## Spreadsheet missing-year matching (PR #37)

- Treat explicit missing release-year placeholders as unspecified rather than invalid; auto-select unique exact matches under existing title/type/language safeguards. Explain why exceptions require review. Standard CSV/XLSX imports also accept missing-year placeholders.

## Import progress and title detail refinements (PR #36)

- Display persistent confirmed cloud-save counts and verification results, parallelise distinct-key imports with four workers and remove the redundant initial pull. Add direct personal-tag removal, actual authenticated detail tab names, Novel Library rating descriptions and an independent boolean rewatch flag/filter.

## Add titles import shortcut and toggle (PR #35)

- Expose the existing Excel/CSV/JSON import directly on Add titles; toggle the view closed to the originating shelf, preserving filters. Confirm before discarding an unconfirmed import. Default blank spreadsheet statuses to Planned without manual opt-in. Parallelise matching with four bounded workers, staggered starts, deduplicated queries and safe stop/retry. No duplicate importer or new dependencies.

## Streamlined spreadsheet import (PR #34)

- Auto-select unique exact matches when supplied year and language agree; show only exceptions by default with compact cover/title/year/language cards, optional ready gallery and collapsed edit controls. Keep one bulk confirmation, existing duplicate and privacy checks, and transient TMDB data.

## Compact browser branding (PR #33)

- Reuse the Novel Library transparent Sun favicon variants and short `TMTVL - …` browser tab titles. Keep private title/tag names out of browser titles and preserve install/header assets. Routine CI does not require automatic hosting previews.

## Overview posters, credits and guided import (PR #32)

- Reuse the batched catalogue summary index for Continue watching on Overview; retain lazy images and no per-title details. Add the Novel-style Created by Taiyou footer credit, with About & credits aligned to the far right. Extract legacy multi-sheet spreadsheets, review statuses and possible duplicates, check with TMDB and preview before revision-safe import.

## Catalogue metadata request reduction (PR #31)

- Replace per-card full detail requests with one bounded summary batch per 24 linked titles, in-tab index reuse and a short-lived provider-only isolate cache. Keep lazy image requests and on-open details, tag parity and all private records unchanged.

## 13 December 2026: unified UI refinements (PR #30)

- Adapt Novel Library PRs #159 and #163: theme-aware Hub footer, compact two-column theme picker, keyboard and mobile geometry tests; preserve About & credits, four existing themes and private service boundaries. Keep Cloudflare Git integration as the sole deployment path.

## 9 December 2026: theme-aware scroll spine (PR #29)

- Port the Novel Library native CSS scroll spine to all four Movies & TV palettes, with static gradient and hover/drag glow, standard browser fallback, forced-colour and touch-safe behaviour. Add Chromium, Firefox and WebKit regression checks. No runtime JavaScript behaviour, authentication or data changes. Move development-only poster/responsive styles to the demo chunk to preserve the existing CSS budget.

## 6 December 2026: documentation reconciliation (unreleased until PR merged)

Refresh active documentation and agent/contributor guidance against production security baseline; distinguish historical setup, current release evidence and open operator checks.

## 6 December 2026: security hardening

- [#26](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/26): signed state and session cookies, no login-start DB writes, verified state replay marker, bounded local auth throttle, eight-hour expiry, revoke all, privacy lock with draft preservation, immutable CI pins, redacted history scan, expanded anonymous smoke. Merged e001831e; [master CI](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/47666211246) and [live smoke](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/47666211229) passed. Two legacy probes failed; see [release evidence](docs/RELEASE_CANDIDATE.md). One-time sign-in required; no migration.
- [#25](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/25): identical alphabetical tag chips and separate personal-tag removal.
- [#24](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/24): live genre navigation, collection strip and card icons.
- [#23](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/23): personal tags, collection picker and create-with-first-title flow.

## Earlier December 2026: editorial tracker

- [#22](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/22): stable URLs, native links, browser history, refresh and sign-in return.
- [#21](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/21): floating action notifications, no layout shifts.
- [#20](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/20): optional add-title details dialog, full-width scenic hero, favourite top right, actor links and cloud icon parity.
- [#19](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/19): genre completeness and banner controls/visibility.
- Earlier redesign and foundation PRs: cloud-only D1 tracking, independent HF OAuth, transient TMDB, private shell, four themes, guided matching, responsive detail UI and read-only season summary. See [decision register](docs/DECISIONS.md) and Git history.

## November 2026: foundation

Initial fictional tracker, distinct movie/TV domain contracts and synthetic checks. Historical [implementation](docs/IMPLEMENTATION_STATUS_2026-11-18.md) and [validation](docs/VALIDATION_STATUS_2026-11-18.md) reports are retained.

## Bulk import and startup (pending release)

Reviewable bulk metadata preparation, owner-confirmed existing app import, themed bootstrap and bounded automatic HF login. No D1 credentials in Actions or change to server authentication.

## Actions storage housekeeping

- Retire obsolete initial readiness, activation and preview workflow definitions while preserving historical scripts and cited evidence. Limit synthetic previews to PRs (one day), failure diagnostics to seven days, preserve manual import output, remove redundant npm cache saves, and keep required tests and live smoke intact. Add a guarded, operator-run historical cleanup utility and standing instructions.
