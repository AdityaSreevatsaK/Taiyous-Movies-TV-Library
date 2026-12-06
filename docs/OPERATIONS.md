# Production and Recovery Runbook

## Current production
https://taiyous-movies-tv-library.pages.dev/ (legacy /private also supported). Cloudflare Pages Git integration builds master with Node 22, npm run build, output dist. No separate public catalogue. The private Functions use TV_DB (Cloudflare D1), independent Hugging Face OAuth, server-only environment variables PRIVATE_ENABLED, PRIVATE_ORIGIN, HF_CLIENT_ID, HF_CLIENT_SECRET, HF_OWNER_SUBJECT, TMDB_TERMS_APPROVED and TMDB_READ_TOKEN. Do not expose values in logs, client bundles or Git. No personal data persists on the client; the theme preference is local and non-sensitive.

## Local checks
Use Node 22+, npm ci, npm run typecheck, npm test, npm run build, npm run check:bundle. Install Chromium and run both Playwright suites described in TESTING.md. npm run dev serves fictional fixtures only at /__demo; the root requires the private API. CI is not itself a Cloudflare deployment barrier: merge only the tested head after review.

## Release
Use a short-lived branch and meaningful commit, tests, reviewed PR, squash merge, successful master CI and Live library smoke. The smoke is anonymous and read-only. Verify the precise SHA and run IDs; do not infer authenticated acceptance from anonymous checks. See RELEASE_CANDIDATE.md.

## Owner acceptance (desktop and phone)
1. Open the root URL and sign in with the existing Hugging Face owner account.
2. Check one existing linked title: poster, metadata, credits, rating and progress. Verify the same record on both devices after synchronisation.
3. Optionally export a backup locally and inspect the import preview with a disposable title; cancel rather than changing existing records. Do not send private backups to CI or commit them.
4. Check the four palettes, narrow layout and keyboard navigation; confirm no disruptive latency or unexpected errors.
5. Confirm acceptance before labelling v1.0 final.

## Recovery
Export a backup before major changes; keep it private. Unsynchronised edits remain in the current tab, so export before closing or reauthenticating. Resolve conflicts deliberately using both versions. Legacy vault recovery is export-only. Roll back code by redeploying the preceding verified Cloudflare build or reverting the release PR through CI; no database migration is needed for this candidate. Never delete/recreate D1 or restore over real records without owner approval, backup and isolated restore test. D1 Time Travel and authenticated production restore are not certified by synthetic SQLite tests.

## Residual risks
Cloudflare edge rate limits, quota monitoring and global atomic duplicate prevention require a separate operator/design decision; no configuration changes are required for this release candidate. Keep provider terms and dependency advisories under review. Report genuine exposure or data loss immediately and stop writes/deployments if necessary.

## Security release and owner operations

Export or synchronise pending edits before the security deployment: existing sessions will be invalidated once and require sign-in. Settings > Data and account > Sign out all devices revokes every current app session after confirmation. If a tab locks with pending changes, keep it open, sign in in a new tab and select Unlock library. Do not enable a second authentication layer without verifying the owner login and changing anonymous live smoke expectations (Access should deny or challenge before application endpoints). Protect both production and preview hostnames, review old preview deployments and restrict access to logs; see https://developers.cloudflare.com/pages/platform/known-issues/#enable-access-on-your-pagesdev-domain. Enable MFA on HF, GitHub and Cloudflare; review GitHub branch protection/secret scanning and rotate any confirmed exposed credentials. No account or dashboard changes made by this PR. Back up privately and verify isolated recovery before any restore.

Emergency sign-out-all remains available even with pending edits; the tab locks and retains those drafts until same-owner reauthentication. Avoid closing it.
