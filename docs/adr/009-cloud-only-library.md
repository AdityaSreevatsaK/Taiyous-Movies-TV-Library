# ADR-009: Cloud-only personal library

Status: owner approved, 2 December 2026. Supersedes the offline editing decision in ADR-008 only.

Normal access requires an active Hugging Face session and connectivity. D1 remains authoritative and revision guarded. No new local durable user records, offline editing, passphrase or active cache-first service worker. Unsaved edits and operation IDs are kept in memory, with explicit pending/conflict indicators, retry and backup export. Closing the tab can lose unsaved edits. No database migration. Legacy encrypted vaults are retained and optionally exportable after owner verification, never silently deleted. Preserve all existing catalogue, import and metadata features. Rollback can restore the prior app and its untouched legacy vault, but must not overwrite cloud records.

The later security release [ADR-011](011-session-and-auth-hardening.md) adds a known-expiry/rejection privacy lock and owner-wide revocation. Pending drafts remain in the existing tab after emergency revocation, not in durable storage. See [current recovery](../PRIVATE_OFFLINE.md).
