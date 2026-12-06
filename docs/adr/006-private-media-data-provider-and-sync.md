# ADR-006: Private records, provider rights, authentication and recovery

> **Historical proposal, superseded.** The approved implementation is described by [ADR-008](008-personal-tracker-foundation.md), [ADR-009](009-cloud-only-library.md), [ADR-010](010-transient-provider-metadata.md) and [ADR-011](011-session-and-auth-hardening.md). See [current contracts](../DATA_CONTRACTS.md). Preserve the original proposal for traceability.


- **Status:** Proposed, not approved or implemented
- **Date:** 2026-11-18
- **Owner:** Movies & TV application; approval required before choosing a live provider
- **Scope:** Private viewing data and media metadata only. This is not a decision to build a streaming service.

## Context

The v1 demo keeps all progress in React component memory. Domain serialisation is versioned to prevent accidental coercion but **does not persist anything**. A film's `watched` state and watch dates are separate from a series' `watchedEpisodeIds`. TV 'completed' is owner-selected, never inferred from a potentially incomplete provider episode list.

Private progress (ratings, watch history, personalised tags, collections and notes when implemented) must not enter any public static JavaScript bundle, Git history, analytics feed or screenshots. Provider metadata and artwork need provenance and rights records. Avoid coupling to the existing novel storage and its OAuth cookies.

## Candidate storage choices

| Option | Benefits | Risks / constraints |
| --- | --- | --- |
| Cloudflare Pages Functions or Workers + D1 for records, optional R2 for authorised images | Same-origin server enforcement, per-record revisions, migrations and backups, accessible from multiple devices | Operational setup, migrations, quotas, recovery and authentication need design and owner approval |
| Dedicated private Hugging Face dataset behind a same-origin server adapter | Matches a pattern used for novels; revision-oriented file storage | Different schema and scopes; whole-catalogue write conflicts, quota/terms and OAuth isolation; never reuse the novel token |
| Local IndexedDB only | Offline-first and minimal external costs | Device loss, browser eviction, no secure multi-device synchronisation, device-access privacy; not suitable as the only durable copy |

**Provisional recommendation:** model storage behind `CatalogueRepository` and `ProgressRepository` ports, and favour record-level revision-guarded server writes after an owner-approved provider evaluation. Do not ship any provider adapter yet.

## Authentication

Evaluate single-origin per-app authentication first versus a dedicated central identity service later. Proposed server controls include an authorisation check on every read/write, an HttpOnly/Secure/SameSite cookie, OAuth state/PKCE, CSRF defence for mutations, explicit CORS allowlists, logout and expiry, rate limits and session revocation. Separate pages.dev origins cannot share a novel-origin cookie by assumption. The optional parent hub is navigation only, never an authentication gate.

## Metadata provider and artwork licensing

Before choosing metadata sources, document each source's terms, non-commercial/personal-use restrictions, rate limits, attribution requirements, caching rules, expiry/deletion rules, permitted image resolutions and redistribution restrictions. Store `sourceIds` separately from opaque local IDs and `artwork` with provider, attribution and licence. Never hotlink remote artwork automatically; validate HTTPS and implement a server-side allowlist/proxy only after security review. No media streams or DRM content are to be stored, embedded or downloaded.

## Versioning and migration

Existing proposed documents have `schemaVersion: 1` and are strictly validated at the import boundary. The validator rejects unknown schema versions, duplicate namespace-scoped IDs, duplicates across a series' season/episode lists, invalid dates and unknown fields rather than dropping them. **This schema has no production records or automatic migration path.** Future version changes require version-to-version tests, a dry-run, immutable pre-migration backup and owner-approved restore rehearsal.

## Revision and backup protocol (before persistence)

1. Server reads and writes use a record revision or ETag (compare-and-swap); stale writes produce a conflict rather than last-write-wins.
2. Create immutable snapshot/manifest with checksum, version, row count and timestamp before schema or bulk changes.
3. Test restoration in a disposable namespace and verify movie and TV counts, episode IDs and private notes.
4. Keep a recoverable tombstone for deletions. Hard deletion requires owner confirmation, verified backup and affected-object summary.
5. On conflict, present both versions; never silently discard unfamiliar episode IDs, even when current provider metadata omits them.

## Offline policy

Do not label a blank offline visit as an offline library. A future service worker must explicitly version caches, exclude credentials and private JSON from public caches, maintain separate offline state and quotas, handle eviction, and reconcile edits after sign-in with revision guards. Unknown offline status must be explicit in UI. No service worker, local storage or offline persistence is currently installed.

## Cost and operations

Do not estimate or commit to pricing without selecting a backend, usage volume and the then-current provider tariffs. Analyse monthly request/storage/egress assumptions and express any costs in both INR and USD once evaluated. Avoid provider costs and paid APIs in GitHub Actions.

## Compatibility, tests and rollback

- Preserve local `kind:id` identity; provider collisions must never overwrite a different work.
- Test unauthorised reads/writes, CSRF, stale revisions, service failure, malformed v1 imports, explicit TV completion, deleted episode IDs, backup round-trip, restore checksums and offline cold starts before launch.
- Roll back code to last known good commit. Roll back data only from a verified immutable snapshot with owner authorisation, not by deleting/recreating the dataset.

## Decisions required from owner

Storage platform, per-app versus central sign-in, selected metadata provider and its artwork rights, offline data retention and authorised devices, backup retention/restore objectives, deployment origins and costs. **No implementation or deployment approval is implied by this ADR.**
