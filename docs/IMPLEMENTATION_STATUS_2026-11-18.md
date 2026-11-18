# Movies & TV implementation status

**Date:** 18 November 2026. **Branch:** `feature/film-tv-catalogue-progress-v1`, PR #2. `master` remains separate until reviewed.

## Implemented on PR branch
- Seven clearly fictional local fixture records, including duplicate *titles* across film and TV and a specials season.
- Responsive film/TV catalogue, title/alias/genre search and filters, details, reversible film watched state, controlled film/series status, and stable-ID TV episode checklists.
- Separate `MovieProgress` / `TelevisionProgress`; per-episode known counts and stale-ID reporting; explicit rather than inferred series completion.
- Strict schema v1 runtime parsers and serialisers (distinct metadata/progress documents), bounded arrays and strings, namespace-scoped IDs, source ID vs artwork provenance separation, version rejection and unit tests.
- The initial scaffold CI ran successfully after a rerun. The domain/UI branch then passed the locked-install quality checks at `675e06ec`. The later browser and bundle-size checks require separate verification.

## Not yet implemented
Private storage, authentication, metadata provider, artwork acquisition, video player or streaming, offline persistence, cross-device sync, backup/restore execution, production deploy, cross-repo Shared Core dependency, browser/E2E automation, ratings, notes or real user data. Demo edits **reset on refresh**. Schema v1 is not a deployed persisted format.

## Verification record
- Node 22 with GitHub-hosted runners; original no-step failure was a runner-access/availability symptom, not a test failure.
- Temporary branch-scoped workflows generated and updated the npm v3 lockfile using `npm install --package-lock-only --ignore-scripts`; both are removed in the feature history. Node 22 locked-install checks are the permanent gate.
- Main CI should now use `npm ci`, `npm run typecheck`, `npm test`, `npm run build`. Record the final executed run URL and commit SHA in the PR before merging.
- Chromium browser smoke checks now target 320, 375, 390, 768 and 1280px; real devices, Firefox/WebKit and full accessibility review remain pending.

## Risk and next stages
1. Review final PR CI and fix genuine errors. Confirm zero network calls and no private data leak.
2. Add component/browser tests with keyboard/focus and narrow layouts; capture device evidence.
3. Obtain owner approval on ADR-006 before implementing any real persistence, auth, provider or import.
4. Add revision-guarded private records, backup/restore and error handling in separately reviewed PRs.
5. Consider Shared Core primitives only after another app demonstrates reuse.

No production release, visibility change, cross-repository edit or permanent data deletion has been performed by this session.
