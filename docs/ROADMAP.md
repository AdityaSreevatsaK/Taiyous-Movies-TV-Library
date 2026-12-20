# Release roadmap

Use [current state](CURRENT_STATE.md) and [release evidence](RELEASE_CANDIDATE.md) for the implemented baseline and exact verification. Re-read current source and open PRs before acting.

## Priority 1: actual owner acceptance

- Verify authenticated desktop/mobile startup, real provider posters/credits, search and rating/save, a reversible two-device edit, privacy lock and all-device revocation. Capture redacted network timings for cold/warm catalogue and first visible covers; no real records in CI.
- Verify private backup/export and isolated restore, Cloudflare production binding/preview inventory, edge Access/rate limits, quotas, account MFA and branch protection. Final owner acceptance before v1.0.

## Priority 2: gated metadata efficiency

- Obtain explicit TMDB account/API retention clearance for all summary fields (including runtime and regular episode count), document expiry/purge/backup obligations, verify backup and disposable migration 0003, then obtain operator activation. See [operations](OPERATIONS.md) and [ADR-012](adr/012-expiring-provider-summary-cache.md). Until then, use transient summaries; do not assume production flag or schema from merged code.
- Measure cover latency after PR #42; investigate compliant artwork caching only if needed, without bypassing owner auth or no-store/privacy requirements.

## Priority 3: maintenance

- Reconcile legacy readiness/activation/preview workflows with the current deployment contract; keep canonical CI and live smoke. The old disabled probe is not an enabled-service test; correct any browser-navigation mismatch rather than weakening auth. Review storage quotas/artefact retention and obsolete runs safely.
- Continue usability and accessibility checks, dependency maintenance and scoped performance improvements. Independent penetration test and full accessibility certification remain outside current verification.

## Deferred / non-goals

Regional provider expansion, durable offline editing, additional themes, video storage/playback, public catalogue, shared OAuth/runtime, cross-media search/collections, automatic fuzzy matching, empty/nested collections, internal actor catalogue and global atomic duplicate prevention are not implemented or not in scope. Legacy episode progress is retained but no episode checklist in production. No unapproved migration, external configuration change or paid capacity.
