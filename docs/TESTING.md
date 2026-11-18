# Test Strategy and Quality Gates

## Commands
`npm run typecheck`, `npm test`, `npm run build`. The initial workflow runs all three on pull requests and master; no browser E2E or deployed smoke exists yet. Do not claim they do.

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
Initial scaffolds intentionally omit persistence, authentication, image/video delivery, end-to-end tests, production CSP configuration and provider integrations. These omissions are documented, not hidden.


## Browser and asset-size gates (PR #2)
The feature branch adds `@playwright/test`, `playwright.config.ts` and `tests/catalogue.spec.ts` with **Chromium** checks at 320, 375, 390, 768 and 1280 CSS pixels. It also exercises film-vs-series isolation with equal titles, specials, watched toggles, refresh-clears-memory semantics, title/alias/genre/status search, keyboard skip navigation and absence of outbound HTTP requests during a demo session.

Run `npm run test:e2e` after `npx playwright install chromium`. GitHub Actions installs Chromium on a runner and runs E2E after `quality`, retaining failure traces only. `npm run check:bundle` checks an uncompressed JS asset budget of 400 kB and CSS of 70 kB after `npm run build`; these are provisional guardrails, not measured real-world load times.

**Limitations:** Chromium smoke tests are not full WCAG audits, actual mobile-device measurements, Firefox/WebKit compatibility checks, public deployment or evidence of private storage/offline operation. Record executed workflow SHA and results before updating completion flags. Browser test reports and traces are excluded from Git.


## Dependency security review
CI additionally runs `npm audit --omit=dev --audit-level=high` on the lockfile after installation. This blocks known high/critical **production** dependency advisories. Dev-only audit, provider/asset security, SBOM, secret scanning and static source review remain separate manual release checks; do not misrepresent the production audit as a complete supply-chain certification.
