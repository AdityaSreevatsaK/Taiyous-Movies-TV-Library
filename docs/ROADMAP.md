# Movies & TV Library: Release Roadmap

## Implemented baseline
- Private, owner-only Cloudflare D1 catalogue and independent Hugging Face OAuth.
- Single authenticated application at / and /private; fictional development fixture only.
- Revision-guarded cloud synchronisation, import/export, duplicate review, recovery and conflict handling.
- Film and series tracking, separate viewing history, ratings, collections, statistics and watchlist.
- Transient TMDB details and poster proxy; explicit provider linking.
- Four approved themes: Charcoal, Plum, Sage and Sepia.
- Locked CI, synthetic Chromium tests, dependency audits, bundle budgets and anonymous live release verification.

## Current release candidate
- Guided metadata matching queue, explicit season progress shortcuts and memoised catalogue calculations.
- PR #14 merged at de5560d1; quality/browser run 46961691113 and live smoke 46961692040 succeeded.
- Final candidate hardening: bounded upstream JSON, reduced idle synchronisation reads, four-palette contrast and focus checks, current runbook and release evidence. See RELEASE_CANDIDATE.md.

## Final owner acceptance
- Sign in on desktop and phone; confirm the same title, personal rating and progress appear after sync.
- Verify actual provider poster, metadata and attribution against a known linked title.
- Verify import preview and export with a disposable synthetic title; avoid touching existing personal records during testing.
- Assess real-device accessibility, visual comfort and responsiveness.
- Confirm release readiness before applying a v1.0 label. CI does not certify WCAG compliance or eliminate all security risks.

## Deferred deliberately
No playback, video storage, public catalogue, extra themes, offline personal data persistence, automatic fuzzy matching or bulk metadata rewrite. Global atomic uniqueness for concurrent new-title writes and edge-level login rate limits require separate design/configuration. No schema migration or sibling changes without explicit approval.
