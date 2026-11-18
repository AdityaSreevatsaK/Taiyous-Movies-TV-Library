# Movies & TV Roadmap and Definition of Done

## Phase 0: safe foundation (current)
- [x] Repository created private, with `master`.
- [x] TypeScript/React/Vite scaffold and responsive, honest no-data UI.
- [x] Domain model and local search tests.
- [x] CI typecheck/test/build (no deploy).
- [x] Agent, architecture, security, contracts and operations documentation.
- [x] Generate and commit `package-lock.json`; move CI to `npm ci` (merged in PR #2).
- [x] Run the full Node 22 CI quality and Chromium browser acceptance checks (run 44317388870, SHA 051df3f3). Local independent tests and device acceptance remain pending.

## Phase 1: read-only useful catalogue
- [x] Implement proposed version-1 local identity, runtime validators and serialisers (PR #2; not deployed; future migrations still require approval).
- [x] Build fictional fixture-powered catalogue, detail view, title/alias/genre/status filters and distinct film/TV controls (PR #2). Ratings and tags remain future work.
- [x] Add Chromium smoke tests for 320/375/390/768/1280px overflow, keyboard skip navigation and workflow actions (PR #2, 8 browser tests passed on 051df3f3). No sensitive persistence.
- [x] Implement separate film/TV fictional fixtures, status filters, pure progress transformations and season/special counts (PR #2). No playback.
- [ ] Demonstrate no accidental network calls to protected providers.

## Public demonstration deployment
- [x] Owner approved an independent Cloudflare Pages Git-connected **fictional demo** project, with `master`, React (Vite), `npm run build`, `dist`, `NODE_VERSION=22` and root left blank.
- [x] Repo prepared for Cloudflare origin, root-relative assets and baseline security headers; removed unused GitHub Pages workflow.
- [ ] Confirm Cloudflare deployment reports success and the actual `pages.dev` URL works on a phone and desktop.

## Phase 2: private personal data
- [ ] Select private persistence backend and per-app authentication after a security ADR.
- [ ] Add input validation and per-record revision-guarded writes.
- [ ] Local read/write, backup, import/export and explicit conflict handling.
- [ ] Proper empty/loading/offline/error states with recovery.

## Phase 3: domain experience
- [ ] Movies and TV series are discriminated domain types. Movies have watched/unwatched and optional watch dates; TV series have seasons/episodes, specials, uneven release orders and watched episode IDs.
- [ ] Tests show that marking a film watched does not affect a series and that season/special handling never invents watched episodes.
- [ ] Verify phone/PC performance and storage quotas.

## Phase 4: ecosystem integration
- [ ] Evaluate stable Shared Core exports and version/pin if objectively useful.
- [ ] Configure verified Personal Hub link; app still works independently.
- [ ] Consider opt-in cross-media tagging/search only with an approved privacy model.

## Phase 5: controlled production
- [ ] Separate staging and production origins, secure server secrets and manual deploy approval.
- [ ] Full E2E, privacy, offline, backup restore, security and performance release gates.
- [ ] Owner signs off on any public visibility or deployment.

## Out of scope until separately approved
Films and TV must not share an ambiguous progress format. No scraping protected video services or claiming licensed playback before integrating authorised sources. No unreviewed bulk migrations, unlicensed content acquisition or automatic deployment. The scaffold must not be marketed as a complete reader/tracker.
