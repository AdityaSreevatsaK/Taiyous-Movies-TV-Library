# ADR-008: Approved tracker direction and implementation boundary

> **Historical approved direction.** Subsequent owner-approved ADRs [009](009-cloud-only-library.md), [010](010-transient-provider-metadata.md) and [011](011-session-and-auth-hardening.md) supersede offline storage, durable provider descriptions and session details. The production app is now deployed. See [current release evidence](../RELEASE_CANDIDATE.md); do not treat the original implementation status below as current.


Status: owner-approved product direction, implementation in progress; no production deployment approval.
Date: 29 November 2026.

## Decisions
Dedicated Cloudflare D1; independent Hugging Face OAuth using the same owner account but separate registration, cookies and scope; TMDB enrichment with manual overrides; Excel/CSV and manual input; integer 1–10 title and optional season ratings; charcoal/gold cinematic UI; full offline editing and synchronisation in the initial private release.

## Foundation
Keep public fictional preview separate. Private v2 records preserve existing v1 descriptive and progress validators, annotations and independent viewing events (including unknown dates and repeat viewings). No v1 production data exists. Existing demo semantics are unchanged. A private UI must use explicit events and local civil dates rather than inferring history from mutable progress. Local IDs remain namespaced; provider IDs are not keys.

D1 uses owner-scoped records, revision compare-and-swap and retained tombstones. The browser uses owner-namespaced IndexedDB transactions and durable pending operation IDs. A lost response retries the same operation; concurrent edits require explicit local/remote resolution. Acknowledgements never overwrite newer drafts. Trusted devices use a passphrase-protected AES-GCM IndexedDB vault. Online owner verification is required at enrolment; offline unlock uses the local passphrase, and synchronisation requires a matching online owner. See ../PRIVATE_OFFLINE.md. Do not discard unsynchronised edits at logout without export or confirmation.

## Release gates still outstanding
Private route, HTTP API, OAuth/session adapter, service worker/app shell, gated TMDB search, import UI and synchronisation are implemented on the feature branch, not released. Remaining release gates include live D1 recovery and actual two-device and owner OAuth acceptance, provider attribution/licence review, safe artwork delivery and separate production approval. See ../PRIVATE_STAGING.md. A production configuration must never reuse sibling credentials. Separate staging and production D1 bindings and test recovery before applying migrations. No private data or secret may be included in a preview build.

## Provider sources
https://huggingface.co/docs/hub/en/oauth
https://developers.cloudflare.com/d1/worker-api/prepared-statements/
https://developer.themoviedb.org/docs/faq

## Rollback
No production migration applied. Revert this change set if needed; existing public demo remains unchanged. Future data migrations need verified backups and restoration in a disposable namespace.
