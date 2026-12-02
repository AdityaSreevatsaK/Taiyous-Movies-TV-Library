# Test Strategy and Quality Gates

## Commands
`npm run typecheck`, `npm test`, `npm run build`. GitHub Actions on pull requests and `master` runs the locked install, production audit, all three commands, bundle budget, Cloudflare build check and 8 Chromium E2E tests. Deployment health and real-device testing must be checked separately.

## Testing layers
1. **Pure unit:** search, identity, sorting, status transformations, MovieEntry, TelevisionEntry, VideoEntry, MovieProgress, TelevisionProgress, invalid/empty inputs and Unicode names.
2. **Component:** keyboard and screen-reader labels, focus order, 320–390px overflow, 768px tablet and desktop layouts. Use deterministic fixtures with no private media.
3. **Repository adapter:** CRUD boundaries, lossless migrations, duplicate IDs, stale revisions, injected errors, cancellation and retries.
4. **Privacy/security:** redaction, invalid input, absent/expired session, forbidden mutations, path traversal, oversized payloads and unsafe URLs.
5. **Offline and sync:** cold offline launch after a controlled cache, browser eviction, two-device conflicting edits, tombstone protection, correct rehydration and recovery.
6. **Domain-specific:** Tests show that marking a film watched does not affect a series and that season/special handling never invents watched episodes.

## Acceptance gates for a feature PR
Every new path has a positive, negative and boundary case. Tests fail on regressions and must not require external tokens. Assertions verify user-visible behaviour, not just DOM presence. Add a reproducible manual plan for gestures/real devices where automation is not possible.

## Release gates (future)
Successful locked install, typecheck, tests, build, vulnerability review, browser mobile/desktop checks, private endpoint auth tests, performance review, real-device sign-off and rollback verification. A green CI alone does not authorise deployment. Record the build SHA and scope.

## Risk register
The fictional demo intentionally omits private persistence, authentication, image/video delivery, any provider integration and a tested production private-data service. Basic CSP/static security headers ship in `public/_headers`, but private API CSP rules, authentication and authorised provider integration are unimplemented.


## Browser and asset-size gates (PR #2)
Merged PR #2 adds `@playwright/test`, `playwright.config.ts` and `tests/catalogue.spec.ts` with **Chromium** checks at 320, 375, 390, 768 and 1280 CSS pixels. It also exercises film-vs-series isolation with equal titles, specials, watched toggles, refresh-clears-memory semantics, title/alias/genre/status search, keyboard skip navigation and absence of outbound HTTP requests during a demo session.

Run `npm run test:e2e` after `npx playwright install chromium`. GitHub Actions installs Chromium on a runner and runs E2E after `quality`, retaining failure traces only. `npm run check:bundle` checks an uncompressed JS asset budget of 400 kB and CSS of 70 kB after `npm run build`; these are provisional guardrails, not measured real-world load times.

**Limitations:** Chromium smoke tests are not full WCAG audits, actual mobile-device measurements, Firefox/WebKit compatibility checks, verified Cloudflare live deployment or evidence of private storage/offline operation. Record executed workflow SHA and results before updating completion flags. Browser test reports and traces are excluded from Git.


## Dependency security review
CI additionally runs `npm audit --omit=dev --audit-level=high` on the lockfile after installation. This blocks known high/critical **production** dependency advisories. Dev-only audit, provider/asset security, SBOM, secret scanning and static source review remain separate manual release checks; do not misrepresent the production audit as a complete supply-chain certification.


## Cloudflare Pages static demo gate
`npm run build` must create `dist/index.html` with root-relative `/assets/` JS/CSS and copy `public/_headers` into `dist/_headers`. GitHub Actions runs `node scripts/check-cloudflare-build.mjs` after build. The check is local/static evidence, not confirmation that Cloudflare deployed or is enforcing headers at the live edge; validate the actual response and UI after the owner creates the Pages project.

## Private tracker foundation

CI also executes a full npm audit including development dependencies. Private record and sync unit tests cover 1–10 ratings, unknown viewing dates, independent viewing history, backup round-trip, namespaced identity, in-flight edits, explicit conflicts and tombstones. A local Node 22 SQLite test executes the actual migration and CAS SQL; it is not live Cloudflare D1 acceptance. IndexedDB transaction/browser, offline cold launch, authenticated HTTP, provider and recovery tests remain release gates.

## Private integration and offline browser suite

After npm run build, run npx playwright test --config=playwright.private.config.ts against the production preview. Synthetic API mocks exercise vault unlock, service worker control, offline cold reload, wrong passphrase and locally persisted rating. The existing public demo browser suite remains separate. No provider keys or real user records in CI. These tests are staged, not verified until actually executed.

## Cinematic catalogue and provider enrichment

The private production-preview suite adds 320/375/390/768/1280px overflow checks and captures only synthetic private screenshots. Combined collection/rating filters, viewing statistics and collection edits are tested against an in-memory mock API with revision checks. Provider details and season tests use synthetic TMDB responses; no credentials or external calls. Actual provider terms, logo, artwork delivery and real D1/OAuth acceptance remain external gates.

## Recovery acceptance

The private browser suite includes two independent browser contexts with a shared synthetic CAS backend, explicit resolution of offline conflicts, propagation to the other device, and a lost acknowledgement that must not increment revision twice. Sign-out must reject outstanding writes. SQLite recovery verifies owner scoping and preservation of deletion tombstones across a synthetic SQL snapshot; this does not certify Cloudflare D1 Time Travel or real cloud backups.

OAuth outbound fetch regression: Workers-compatible manual redirect mode, reject unexpected provider redirects without following them or issuing a session. Live activation smoke verifies the initial OAuth redirect and state cookie without logging their contents or visiting the provider. Actual owner callback requires browser acceptance.

## Cloud-only release (2 December 2026)
Supersedes the offline-vault acceptance suite: automatic authenticated open, cloud save/reload, no local persistent record storage, disable edits offline, logout/unauthenticated denial, two-device conflict resolution and lost acknowledgement retry in memory. Legacy vault recovery is export-only; no automatic deletion or migration. Existing responsive and import coverage remains.

TMDB search regression: mock owner session, disabled configuration, empty results, selectable matches, media-type changes, and safe upstream error mapping. No live provider calls in CI.

TMDB retention regression: selected search result saves owner label/year and reference only; provider description/year/genre/runtime/poster remain transient; reload discards live display fields. Season import keeps opaque IDs and generic numbering rather than provider episode names/runtime. No D1 schema migration.


## Private cinematic catalogue gates

Synthetic Playwright coverage must verify responsive 320/375/390/768/1280px layouts, bounded card widths even for tiny libraries, navigation, keyboard focus on return from title details, separated import controls, existing search/record/sync/recovery flows, and no persistent provider artwork. Review synthetic screenshots at 390px and 1280px before merging. Authenticated production checks must verify actual TMDB poster/logo loading and existing records; no real personal data in CI screenshots.

Additional regressions cover four-request artwork scheduling and queued cancellation, search and automatic grid artwork, link-in-place personal field preservation, two-column narrow layout, brand file build validation, and read-only access during a disconnected session.

## Unified entry and theme acceptance

Test the production build at `/` and `/private`, with anonymous session denial and authenticated synthetic records. The local fictional fixture remains at `/__demo` solely for development regression tests. Check each of the four palettes, reload persistence, theme-aware branding, no horizontal overflow and cloud status transitions. Theme selection is the only new localStorage write and contains only a palette ID. Cloud records and provider data remain memory-only client-side.

## Live release smoke

The master-only Live library smoke workflow compares the deployed root and legacy entry asset with its local build and checks five unauthenticated API denials. It performs no OAuth login, owner data access or writes. A mismatched build fingerprint is a release verification failure, not proof of an authentication vulnerability. The private shell also tests keyboard skip navigation, disclosure dismissal and disabling edits when the owner identity changes.

Import confirmation refreshes the authenticated catalogue before staging, then rechecks local IDs (including tombstones), normalized title/type/year and provider IDs. This avoids duplicates already visible at confirmation; it does not claim atomic cross-device uniqueness for separate new IDs. Regression tests cover the stale-preview case, provider duplicates and blocked cross-site OAuth initiation.

Guided matching tests use synthetic provider results and assert no writes before explicit selection, unchanged personal annotations and skip/revisit. TV shortcut tests assert that progress changes without rewriting history or inferring completion. Actual device latency and provider content remain owner acceptance checks.
