# Test strategy and quality gates

## Execute

Node 22+ and committed lockfile:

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
npm audit --omit=dev --audit-level=high
npm audit
```

CI also performs a digest-pinned, redacted reachable-history Gitleaks scan; pinned action revisions; synthetic desktop/mobile screenshot capture (successful visual-relevant PR previews only, one-day retention; no docs-only uploads; optional failure evidence seven days). No owner credentials, paid API requests or real personal records.

## Required coverage

| Area | Regression coverage |
| --- | --- |
| Domain / record contract | Stable kind-separated IDs, validation, explicit status, dates/history, retained unknown episode IDs and old optional annotations; import/export bounds, CSV/XLSX safety, duplicate review and tombstones |
| D1 / sync | SQLite-backed adapter, revision CAS, lost-acknowledgement retry, conflicts, two independent synthetic contexts, single read pull per idle refresh |
| OAuth / API | HMAC state/expiry/tamper/PKCE, wrong owner, replay, zero login-start allocation, invalid/expired signed session without D1 lookup, eight-hour sessions, CSRF and owner-wide revocation, bounded inputs/upstream and fixed provider requests |
| Client privacy / recovery | Signed-out and offline states, privacy lock on expiry/rejection, same-owner unlock and pending draft retention, legacy recovery export only |
| Discovery / metadata | Search both kinds, manual entry and explicit match, add-dialog save/skip/cancel, no implicit history or provider persistence, fresh live metadata after reload, poster fallback, bounded cast/season totals |
| Tags / collections | Unified alphabetical linked chips, live/saved/personal labels, partial lookup failures, no writes during browsing, suggested tags, separate removal, collection creation and membership links |
| Routes | All sections, stable direct title and scoped tag/collection links, refresh/history, restored shelf filters, validated login return and unavailable titles |
| Presentation | Four palettes, keyboard skip/focus, native dialogs, no horizontal overflow at 320/375/390/768/1280px, narrow-gutter scenic hero, top-right favourite/collections, icons, toast positioning/expiry and no layout movement |

Targeted palette contrast tests require text and primary foreground/background >=4.5:1 and control boundaries >=3:1. This is not full WCAG certification. Four upstream summary requests per batch and cancellation of browser batch requests, continuous shelves; up to 24 summary identities per batch, six first for large cold loads; built JS <=400000 bytes and CSS <=70000 bytes. Do not increase budgets merely to pass CI. Inspect generated synthetic screenshots on UI changes.

## Release gates

Verify Movies and TV must pass at exact combined PR head (quality, secrets and browser). Review the diff, merge only within owner-authorised scope, then verify master CI and separate Live library smoke. The canonical production smoke checks deployed entry fingerprint, ten shell paths, headers, seven anonymous read denials, three anonymous mutation denials and invalid OAuth callback. No authenticated data or actual owner writes. The disabled readiness and historical activation checks are not equivalent to current live smoke; see [operations](OPERATIONS.md) and [release evidence](RELEASE_CANDIDATE.md) for their failures and intended scope.

Draft and sign-in regressions (`drafts.test.ts`, `drafts.spec.ts`, `sign-in-failure.test.ts`, `auth-integration.test.js`) cover text surviving another save, navigation and the lock; no draft text in the locked page or browser storage; review of a record changed elsewhere; discard on account change; fixed callback failure codes without reflected parameters; unchanged JSON for other clients; and no automatic sign-in loop.

## Limitations

Synthetic tests do not certify real OAuth callback, TMDB delivery, real D1 restore, live device timing, full accessibility or complete security. Actual owner sign-in, two-device sync and edge controls remain acceptance actions. Preserve exact run evidence in release documentation; no suppression or invented tests. Historical validation details are available in Git and the dated reports.

Bulk preparation tests cover exact matching, unresolved IDs, duplicates, research-only sources, schema validation and unsafe input. Startup tests cover theme-aware blocking splash, one-attempt fallback, deep-link resumption and explicit sign-out. Synthetic tests do not prove real HF consent-free login.

## Scroll spine regression

The private Chromium suite and dedicated Firefox/WebKit suite run `tests-private/scroll-spine.spec.ts` against the production build with synthetic API responses. Check all four theme tokens, thumb/track contrast, Chromium gradient/glow and dimensions, standard-colour fallback where supported, nested/horizontal and keyboard scrolling, forced colours and touch-emulated native overflow. WebKit is an engine proxy, not physical Safari or iOS acceptance; native overlay visibility and visual hover/drag appearance remain device-dependent.

Development-only poster and responsive CSS is loaded by the fictional demo chunk, not by the production shell, to keep the existing 70,000-byte CSS budget intact. The existing demo browser suite guards its layout.

## Unified UI regressions

`theme-control.ts` opens the compact disclosure and explicitly selects a theme; all former native select callers use it, retaining their existing assertions. `theme-menu.spec.ts` checks actual collapsed/expanded state, active checkmark, two-column geometry and viewport bounds at 320/375/390/768/1280px, each theme, text contrast, clickability, keyboard arrows, Escape/outside dismissal, focus restoration and reload persistence. Route tests verify the Hub footer on catalogue/details/settings, 44px target, actual intercepted same-tab navigation without referrer or mutation. Scroll-spine regression still runs across Chromium, Firefox and WebKit. Existing auth/offline/metadata tests stay enabled.

## Catalogue request regression

The 15-title synthetic catalogue must make one summary request, zero full detail requests and zero writes on the shelf; filtering and return navigation reuse the session index. Opening a title requests full details with cast once. Unit tests cover identity validation, partial failures, cache TTL, bounded concurrency and warm reuse. The live smoke checks anonymous denial for the new endpoint. Browser image loads are separate eager/lazy requests, not metadata details. Cold worker isolates may need fresh upstream summaries.

Regression: Overview continues watching with one summary batch and zero details requests, reuses artwork across navigation, and shows the creator credit. Legacy XLSX synthetic multi-sheet fixture verifies extraction, explicit blank-status policy, TMDB search, no write before confirmation and personal notes preservation; standard workbook/formula rejection remains covered.

Browser-branding regression checks cover all four favicon variants by palette, SVG content in the built assets, static home title, all route labels and history/reload navigation without private names in document titles.

Compact import regression: unique exact matches (including absent source year) become ready automatically, ambiguity and incompatible year/language require review, and candidate cards show the actual poster reference and original language. Verify the default exceptions-only view, collapsed editing, mobile geometry and no writes before confirmation.

A 100-title synthetic workbook must match without any individual review cards, optionally display a paginated 12-card gallery, and require only one final confirmation. Candidate choices initially show up to three matches with an explicit expansion for more.

Add-view regression covers opening discovery and the shared Excel importer, toggling back to a filtered shelf, direct-route fallback, mobile geometry and cancellation of an unconfirmed import without writes. The Settings entry remains available and uses the same import flow.

Legacy status regressions cover omitted and whitespace-only statuses automatically becoming Planned, preservation of explicit statuses, unknown-status rejection and bulk import without a checkbox. The 100-title fixture includes both blank and explicit statuses.

Parallel import tests verify overlapping requests, maximum four concurrent searches, query deduplication, stopping on provider failure, cancellation without late publication and 100-title browser matching without private writes. Starts are staggered by 100 ms; no automatic retries after a provider error.

Bulk save regression: atomic staging, four distinct-key writes, lost acknowledgements, conflict exclusion, persistent verified count and navigation/dismissal. Tag removal preserves provider genres and alphabetical links. Browser titles, rating descriptions and independent rewatch flags/filter are tested using synthetic records.

Missing-year regressions cover legacy extraction, title suffixes, exact title/language matching, standard CSV imports, record creation without invented years, and explicit ambiguity/invalid-year review reasons.

Catalogue regressions cover 30 titles on a single continuous shelf, two bounded summary batches, full-catalogue language filtering, details language, category overrides, backup compatibility, navigation reuse without repeat requests or writes, and mobile geometry.

Collection deletion tests verify cancel writes nothing, all selected memberships are removed, unrelated collections and title data survive, and the result persists after reload. Fresh cloud state and per-record revisions guard against concurrent changes; partial failures are not reported as success.

Compact shelf regressions cover absence of duplicate category buttons on all shelves, main-navigation filtering and optional scoped media-type filtering, persistent language/status/search controls, advanced filters and mobile geometry, and separate clickable completed-drama/TV counts.

Save latency regression: a 195-title synthetic catalogue requires ten initial pages, but a clean rating edit uses one session request, one CAS POST and zero catalogue GETs. Verify no saved toast before acknowledgement, a delayed periodic read does not block the edit, two-device conflicts and lost acknowledgements remain recoverable, and an initial successful import uses no redundant post-save pull.

Detail layout regressions cover year/language browse links, reload, transient year filtering, Specials last, no idle tag suggestions, hero collection picker, comments before metadata and narrow viewport geometry.

ADR-012 regressions: compact 195-record read uses two 100-row pages when under byte budget; large UTF-8 notes exercise byte-budget continuation and tombstones/owner isolation. SQLite validates gated migration, 24-key writes/80-key reads, expiry/purge and owner scope. HTTP tests require owner session and both approval flags, prove warm reads make zero upstream calls, refresh and missing/expired recovery. Browser cold 195-title scan and warm reload verify three cache-only reads, zero new provider lookups, year/language filters and no personal writes. Synthetic evidence is not live activation.

Master Controls regressions use its accessible navigation label, retain the /settings URL and verify the Analytics and Library management links. Watch-time unit regressions cover completed films, provider estimates for completed series, explicit partial episodes, watched specials, missing metadata and category totals without counting rewatches twice.

Cover priority regression holds the second cold metadata response for a synthetic 30-title catalogue and checks that the first six alphabetically visible covers render first, with no per-title detail requests, no personal writes and no repeated fetch on route changes. Test responsive thumbnail selection attributes, eager/lazy behaviour, fixed-size poster validation, anonymous denial, no-store and oversized response rejection. Existing warm-cache batch and zero-upstream assertions remain.

Watch-time display tests cover days rounding, zero and sub-day values, and the exact hours/minutes tooltip on hover and keyboard focus.

Use checksum-valid synthetic image bytes; the cold-load test must verify actual decoding before releasing the second metadata batch. Do not replace it with DOM-only assertions. Keep exact day/hover/focus assertions. See [release evidence](RELEASE_CANDIDATE.md) for the current counts and known historical failures.

Actions housekeeping policy is tested with `node --test scripts/actions-housekeeping.test.mjs` in the quality gate. No remote writes occur in CI. See [runbook](ACTIONS_HOUSEKEEPING.md) for the separate manual inventory/apply procedure.
