# ADR-012: Optional expiring provider summary cache

Status: owner-approved implementation, production activation gated. Decision supersedes only the no-persistent-summary provision of ADR-010 when explicitly enabled.

## Context

The continuous catalogue and language filters load linked identities in 24-key batches. On cold isolates the underlying provider receives one detail lookup per ID. This is a poor startup path for hundreds of titles. Personal records also previously required 20-row HTTP pages.

## Decision

- Keep D1 private_records authoritative and unchanged. Add a separate derived provider_summary_cache table scoped to the verified owner and provider identity. Never copy provider descriptions, title labels, cast, individual episodes, image bytes, personal annotations or history into this cache. The implementation additionally includes validated aggregate runtime and regular episode count for watch-time estimates; these fields must also be covered by provider retention clearance before activation. Store only validated summary fields, with a 30-day expiry.
- Use owner-authenticated, no-store cache-only reads in batches of up to 80 identities. Missing/expired entries use the existing four-worker upstream path, with a six-key first batch for large cold catalogues and subsequent batches of at most 24; one bounded SQL upsert writes each successful batch. Full details/credits still fetch only on opening a title. Explicit Settings refresh bypasses stored and isolate summaries. Failures remain visible and retryable.
- Backfill is lazy and resumable: after activation, the first unlocked session scans linked titles and displays progress. Subsequent loads reuse successful unexpired D1 summaries. New linked titles join the same path. No scheduled task, public workflow or private data export.
- New clients opt into up to 100 records per read, bounded by a 2 MB SQL payload budget and cursor continuation. Old 20-row clients remain supported. No write/CAS semantics change.
- Do not enable persistent storage merely because TMDB_TERMS_APPROVED is true. The official API terms page at https://www.themoviedb.org/api-terms-of-use was inaccessible during review. The official developer FAQ confirms non-commercial use/attribution but does not establish retention permission. Owner must verify current account terms, permitted scope and retention before setting TMDB_PERSISTENT_CACHE_APPROVED=true. Default is disabled.
- Expired data is never served and is removed on active cache reads. D1 has no automatic row TTL: an inactive library can retain expired rows physically. Before activation confirm an operational purge procedure that satisfies the verified licence, including inactivity, backups/time travel and termination; see Operations. The cache is not part of exported personal backups. Disable flag and purge derived rows if terms change. Do not claim automatic physical expiry while inactive.
- Apply only migration 0003 after backup and disposable database validation. Never rerun existing migrations. Roll back by disabling the flag; existing records, auth and transient metadata continue to work.

## Evidence required

Local SQLite migration, expiry/purge, owner isolation, compact page bounds and HTTP auth tests; browser cold/warm load and unchanged rating save tests. Live activation and actual owner backfill are separate operational acceptance, not implied by merge.
