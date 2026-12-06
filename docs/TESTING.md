# Test Strategy and Quality Gates

## Execute
Node 22: npm ci, npm run typecheck, npm test, npm run build, npm run check:bundle. Install Chromium with npx playwright install chromium; run npm run test:e2e and npx playwright test --config=playwright.private.config.ts (production preview). CI also runs production and full dependency audits, static Cloudflare checks and synthetic screenshot capture. No owner credentials or paid provider calls.

## Release gates
- Domain validation, stable IDs, film/TV isolation, episode progress/history, imports, duplicate detection, bounded provider payloads.
- SQLite-backed D1 adapter and OAuth integration: state consumption, owner scope, expiry, CSRF, redirect rejection, revision CAS and tombstones.
- Synthetic Chromium: root and legacy paths, signed-out/online/offline states, four themes, responsive 320/375/390/768/1280px, keyboard skip, focus restoration, guided matching and artwork, import, recovery, two independent contexts with conflict handling and lost-acknowledgement retry.
- Targeted palette contrast: text and primary foreground/background >=4.5:1; control boundaries >=3:1 across base, surface and pale tokens. These assertions do not certify WCAG conformance.
- Bounded artwork concurrency and cancellation; idle synchronisation requires only one catalogue pull per refresh (a second pull remains after writes). Total built JS <=400,000 bytes and CSS <=70,000 bytes. These are engineering budgets, not live device timings.
- Master-only live smoke verifies deployed entry fingerprint, root and legacy pages, security headers and seven anonymous API denials; no OAuth navigation or writes.

## Evidence and limitations
See RELEASE_CANDIDATE.md and exact PR/run logs. A passing mocked test is not proof of real owner authentication, TMDB availability, real D1 backups, actual device latency, screen reader compatibility or complete security coverage. The former offline vault is export-only recovery; the current library has no durable client-side personal data. Never test against real records in CI. Final owner acceptance and safe rollback instructions are in OPERATIONS.md. Historical test milestones remain available via Git history and the dated validation report.

Detail redesign regressions cover 320/390/768/1280px, back navigation and focus, non-touching search controls, quiet synchronisation, obvious TMDB linking and attribution in Settings. Review synthetic detail screenshots before release. The real unlinked series needs an owner-selected provider match.

Story-first gates cover top navigation, explicit rating controls, actionable metrics, mixed-media search, auto-loaded transient TV totals and story, existing-title detection, and no implicit writes from browsing metadata. Synthetic preview review remains required before merge.

Editorial parity tests assert a read-only season summary without track buttons or implicit writes, preserved existing progress, cast sanitisation and optional credits query, visible names/roles/profile proxy and the Novel-style icon-only cloud disclosure. Cloud sync assertions use the refresh action inside that disclosure. Existing revision, privacy and recovery gates remain.

Hero regressions verify multiple provider genres plus owner genres, single-genre results without fabricated tags, no writes during metadata browsing, one accessible favourite toggle, preserved personal fields, removed linked-title metadata shortcut, and responsive widths 320/390/768/1280px.

Photographic hero tests use a bright synthetic image, assert full image opacity, no filter or mask, faint left-only overlay, local title contrast, all four palettes and four responsive widths. Capture bright hero desktop/mobile screenshots for inspection; no private artwork or paid calls.

Add-title dialog tests cover cancellation and Escape/focus restoration, no write before confirmation, movie completion with explicit annotations, series status options, Skip & add ignoring draft details, one record write per confirmation, and mobile/desktop preview capture. Initial-record unit tests cover both media types and invalid status/rating, with no invented viewing history.

Full-width hero regressions assert narrow gutters, top-right favourite bounds, no zero-count banner, allowlisted scenic URLs, original opacity and local contrast. Synthetic scenic responses avoid real CDN calls in the photographic test. Filmography links use validated TMDB person IDs; cloud icon tests compare the exact Lucide path and dimensions across four widths. No owner records used.

Notification regressions assert fixed top-right positioning, unchanged hero position, confirmed cloud values, preserved focus, dismiss/expiry, mobile bounds and no false success on lost write acknowledgement. Existing recovery tests verify nonzero pending counts in cloud disclosure.

Route regression coverage: all section paths, kind-separated stable IDs, encoded opaque IDs, malformed paths, root/legacy aliases, native link hrefs, direct navigation, refresh, Back/Forward, missing titles, filtered overview links and mocked same-tab sign-in resumption without writes. Live anonymous smoke checks direct section/title shells while retaining seven API-denial checks. Real Hugging Face redirect acceptance remains owner verification.

Returning from a title restores the originating shelf's in-memory filters for the current tab. Metadata reload regressions verify the same title URL, a newly fetched description and unchanged saved metadata (no additional record writes).

Personal organisation tests cover optional tag field and old-record compatibility, duplicate/invalid tag rejection, backup round trip, scoped links, cross-kind exact tag filtering, create collection with first title, existing membership, reload and mobile bounds. Real owner data is not used.

Live-only genre regression checks a film and series whose saved genre arrays are empty, linked from the card and banner, matched after reload without writes, desktop collection alignment, card icons and mobile overflow. Existing tag and collection tests remain.

Security tests cover signed state binding/expiry, tamper rejection, zero login-start database allocation, verified state consumption and replay, eight-hour sessions, owner-wide revocation, cross-origin denial and client privacy lock/recovery. Live smoke includes anonymous mutation denial and invalid callback without owner data. Redacted full reachable Git history scanning and pinned workflow actions are mandatory. No load testing against production.

Session HMAC regression verifies fabricated/expired signatures are rejected, including a forged well-shaped cookie at the HTTP boundary without a database or outbound request.

Uniform tag regression verifies natural A–Z order, source-label precedence without mutating stored order, identical computed chip styling, navigation links, no inline removal, personal-only removal through metadata management, reload persistence and responsive widths 320/375/390/768/1280px. Capture tag card screenshots on mobile and desktop.
