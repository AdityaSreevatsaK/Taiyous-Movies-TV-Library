# Production and recovery runbook

## Current deployment

[Production library](https://taiyous-movies-tv-library.pages.dev/) (legacy /private supported). Cloudflare Pages Git integration uses master, Node 22, React/Vite, npm run build, output dist, repository root. GitHub CI is not a Cloudflare deployment barrier. Public shell, owner-only API.

Deployment authority: Cloudflare Pages Git integration for project `taiyous-movies-tv-library`, hostname `taiyous-movies-tv-library.pages.dev`, production branch `master`. Actions build, test and verify the release; they do not upload a deployment. Keep Git-triggered production builds enabled; automatic preview builds are optional and can be disabled to avoid deployment accumulation. Use synthetic browser CI for routine PR acceptance and request a hosting preview only when needed. Do not copy the Novel Library's Actions-only deployment settings here. In Cloudflare Dashboard → Workers & Pages → this project → Settings → Builds & deployments, verify the Git repository, branch, build command `npm run build`, output `dist`, root and Node 22. If a future migration introduces a verified Actions deployment, disable independent Git production and preview builds only after that path is proven. Inspect Cloudflare build logs separately from GitHub CI. Verify the exact deployed shell/asset using the live smoke workflow; a merged PR alone is not publication evidence.

| Server configuration name | Purpose |
| --- | --- |
| TV_DB | D1 binding (existing production database) |
| PRIVATE_ENABLED | true for active service; false for intentional disabled readiness |
| PRIVATE_ORIGIN | Exact designated HTTPS origin |
| HF_CLIENT_ID, HF_CLIENT_SECRET | Independent confidential OAuth client (secret server-only) |
| HF_OWNER_SUBJECT | Verified immutable owner subject, not a display name |
| TMDB_TERMS_APPROVED | Explicit provider terms approval flag |
| TMDB_READ_TOKEN | Server-only read token |
| TMDB_PERSISTENT_CACHE_APPROVED | Separate explicit retention clearance; disabled unless true |

HF redirect URI: production origin + /api/private/callback; openid profile only. No dataset scope or shared session. Never expose configuration values/credentials or owner identifiers in Git, logs, client variables or handovers. The initial tables were reported manually created; do not reapply migrations or assume Wrangler tracking exists. Separate disposable staging bindings and credentials, never production D1 for previews. [Historical staging notes](PRIVATE_STAGING.md) are not current activation instructions.

## Release and workflows

Use short-lived branch, reviewed exact passing PR head, synthetic evidence, squash merge, master CI and live smoke matching release fingerprint. See [testing](TESTING.md) for local commands and [release evidence](RELEASE_CANDIDATE.md) for exact latest verified run.

| Workflow | Intended use |
| --- | --- |
| Verify Movies and TV | PR and master: secret scan, quality, demo/private Chromium and Firefox/WebKit scroll-spine suites |
| Live library smoke | Enabled production: release fingerprint, anonymous read/write denial, invalid callback |
| Initial production readiness (disabled) | Historical disabled-service setup only; fails by design when enabled |
| Production activation smoke | Historical enabled-service login initiation probe; currently failed HTTP 403; needs navigation-compatible probe, do not weaken auth |
| Disabled Cloudflare preview smoke | Historical feature/private-tracker-foundation branch only |
| Prepare bulk library import | Manual public metadata-only preparation; one-day artefact, no D1 writes |

The two initial workflows trigger when their own files/scripts change on master and allow manual dispatch. They are not current deployment gates; investigate failures rather than ignore them. Workflow retirement/retention is separate from this documentation-only change. Do not run disabled readiness on the enabled site or disable the site to satisfy it. Actual owner sign-in remains required even when canonical live smoke passes.

## Owner acceptance and recovery

1. Sign in again after security update; confirm catalogue, real TMDB art/credits, tag links and a known title.
2. Check desktop and phone sync after a deliberate reversible edit; do not use private records in CI. Verify four palettes and layout.
3. Export a private backup from Library management, validate in an isolated environment with disposable database and credentials; inspect import preview and cancel if not restoring. Backups are plaintext. Never paste private backups into Git/chat.
4. Confirm final acceptance before a v1.0 tag.

Sign out all devices is under Settings > Data and account. Session expiry locks the UI; pending edits remain only in current tab. Sign in again in another tab and Unlock library. Do not close tab until pending work is synchronised or safely recovered. Normal sign-out blocks dirty records; emergency revoke-all locks dirty tab. Legacy vault recovery is export-only. Resolve conflicts explicitly; never overwrite both copies or delete/recreate live D1. Rollback by reverting reviewed code or redeploying known good build, with security implications reviewed. No production migration is verified; 0003 is separately gated below.

## Operator actions outstanding

Cloudflare Access for production/preview, edge rate limiting and quota monitoring, historical deployment inventory, account MFA, GitHub branch protection, isolated actual D1 restore and private backup retention remain unverified. Do not change account settings without authorisation. If Access is enabled, intentionally adapt live smoke to the edge challenge rather than weaken access. Refer to [security](SECURITY.md) and [release evidence](RELEASE_CANDIDATE.md).

Bulk metadata preparation is documented in [BULK_IMPORT.md](BULK_IMPORT.md). It does not require D1 credentials; an optional separate GitHub TMDB_READ_TOKEN secret enables API confirmation. The app retains the same OAuth/CAS import boundary. Startup auto-login uses ordinary browser navigation, one attempt per tab, and respects explicit sign-out; owner/provider consent is still required when HF asks.

## Optional D1 catalogue cache activation (ADR-012)

Do not activate until CI is green, the owner has checked current TMDB API/account terms for this retention scope, a private database backup and disposable migration test are verified, and a purge procedure is agreed. The code ships with the new cache disabled. Existing reads and writes continue without migration.

1. Inspect the exact production TV_DB binding in Cloudflare. Back up privately; test the new migration on a disposable database. Apply **only** `migrations/0003_provider_summary_cache.sql` from the reviewed release to the existing production database, using Dashboard D1 SQL or authenticated Wrangler `d1 execute <verified-database-name> --remote --file migrations/0003_provider_summary_cache.sql`. Do not reapply 0001/0002 or guess the binding name. Verify the new empty table and expiry index without reading owner records.
2. In Cloudflare Pages Production variables set `TMDB_PERSISTENT_CACHE_APPROVED=true`, only after the provider retention clearance. Keep existing terms/token settings unchanged. Redeploy the exact green release using Git integration. Open the authenticated library once; Master Controls > Library management > Catalogue metadata shows loaded count and cache status. Cold backfill writes only derived cache rows. Reload and inspect Network: cache-only reads return warm entries with no missing-summary fetches. Check known titles and rating save separately.
3. Expiry is 30 days; active cache reads purge expired rows. D1 does not automatically delete inactive rows. For inactive libraries, use an operator purge within the verified terms retention window; consider D1 backup/time-travel retention as part of that review. To purge expired rows execute `DELETE FROM provider_summary_cache WHERE expires_at <= unixepoch();`. On licence termination or rollback, first disable `TMDB_PERSISTENT_CACHE_APPROVED` and redeploy, then `DELETE FROM provider_summary_cache;` if necessary. These commands affect only regenerable metadata, never private_records. No scheduled job is installed. Do not enable if a compliant retention procedure cannot be maintained.

Cover performance: the first six missing summaries in a large cold catalogue are loaded in current shelf order before normal 24-key batches. Authenticated poster responses remain no-store, with w185/w342 responsive shelf variants. The initial metadata and poster timing should be measured separately in the authenticated Network panel. This does not activate persistent metadata or artwork caching.
