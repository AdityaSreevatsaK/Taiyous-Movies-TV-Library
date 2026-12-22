# Data contracts, identity and migration

## Authoritative schema

Production persists `PersonalRecord` v2, defined in [records.ts](../src/private/records.ts). Nested entries and progress use the strict v1 domain validators in [validation.ts](../src/domain/validation.ts) and [types.ts](../src/domain/types.ts). V1 standalone catalogue/progress documents remain supported domain shapes, not the production backup format.

| Field | Contract |
| --- | --- |
| schemaVersion | 2 |
| entry | movie or tv; opaque local id, title, aliases, saved genres; optional releaseYear, synopsis, sourceIds, artwork provenance; movie runtimeMinutes or TV seasons/episodes |
| progress | kind and mediaId must match entry; explicit status and updatedAt; film watched and optional watchDates; TV watchedEpisodeIds |
| annotations | rating integer 1–10 or null, favourite boolean, optional rewatch boolean (absent means false), notes up to 10000 characters, seasonRatings up to 100 (TV only), optional collections, personalTags and TV-only seriesCategory |
| history | Up to 10000 distinct viewing events, each opaque id and civil date YYYY-MM-DD or null; optional episodeId for TV only |

Movie statuses: planned, completed, dropped. TV statuses: planned, watching, completed, paused, dropped. New records are planned/unrated, not favourite, empty notes/history; explicit completed film sets watched true. No inferred date or episode events. Legacy season ratings, slots and checked IDs are preserved even if absent from live provider results. Current UI does not expose episode tracking edits.

Local record key is `kind:id` (ID 2–100 allowed characters per validator). Provider IDs are references, not keys. Reject unknown fields, invalid versions, duplicate IDs, invalid dates and mismatched progress. Do not modify saved personal information on metadata browsing. Live TMDB descriptive fields are transient, not persisted on provider linking; manual fields are supported. See [ADR-010](adr/010-transient-provider-metadata.md).

Personal tags: optional array up to 50, each up to 45 characters, normalised NFKC/case/whitespace uniqueness; no slashes or control characters. Collections: optional up to 30 names per title, each up to 80 characters, case-insensitive NFKC uniqueness; new UI-created names also validate route-safe labels. Old records can omit both arrays. Collections have no independent row, empty standalone collection or hierarchy. Removing membership does not remove a title.

## D1 and synchronisation

[migrations/0001_private_records.sql](../migrations/0001_private_records.sql) and [0002_private_auth.sql](../migrations/0002_private_auth.sql) define existing tables:
- private_records: owner_subject + media_key primary key, revision, value_json (null tombstone), last_operation.
- oauth_attempts: state_hash, verifier (legacy column; now blank for consumed verified owner state), expiry.
- private_sessions: token_hash, owner_subject, expiry; indexed expiry.

The owner is supplied by verified server config/session, never request body. Record values capped at 500000 UTF-8 bytes. GET records supports legacy 20-row pages and limit=100, with a cumulative 2 MB payload budget and explicit cursor continuation. Write operation includes id, key, baseRevision, value (record or null). Base revision 0 inserts only absent row; CAS updates the expected revision. Same last operation and value can acknowledge a lost response; otherwise return conflict with current remote. Retain tombstones and both conflict versions; never silently overwrite. Global duplicate prevention across concurrent distinct IDs is not guaranteed. See [sync.ts](../src/private/sync.ts), [d1.ts](../src/private/d1.ts).

## API boundary

All routes below use /api/private prefix. Enabled owner session required except readiness/login/callback. Mutations require POST, exact same Origin and X-Taiyou-Request: 1. Record body is bounded JSON. Read responses and provider images are no-store.

| Method and path | Purpose |
| --- | --- |
| GET /readiness | Disabled-only configuration/schema probe, special request header |
| GET /login, /callback | Owner OAuth navigation; signed state, PKCE and one-time verified owner consumption. A failed callback navigation redirects to /private?sign-in= with a fixed code; other clients receive the JSON status |
| GET /session | Owner and expiry |
| GET /records?after=…&limit=100 | Paginated remote records (legacy default 20, opt-in up to 100) |
| POST /records | Revision-guarded operation and applied/conflict result |
| POST /logout, /logout-all | Revoke current or all owner sessions |
| GET /metadata | kind + q search |
| GET /metadata/catalogue | Up to 24 unique comma-separated `movie:id`/`tv:id` keys; partial `{items:[{kind,id,genres,poster?,originalLanguage?,year?,runtime?,episodeCount?}]}`; owner-only, no-store, optional derived-cache writes when approved; never personal writes |
| GET /metadata/catalogue-cache | Up to 80 keys; returns enabled flag and unexpired summaries only, no upstream lookup; gated by both terms flags |
| GET /metadata/details | kind + id, optional include=cast |
| GET /metadata/season | provider id + season number |
| GET /metadata/poster | validated path, fixed w342 default, size=thumbnail w185 or size=backdrop w1280; bounded, no-store |
| GET /metadata/logo | fixed provider attribution asset |

See [server.ts](../src/private/server.ts) for exact parsing/statuses. Auth failure 401; forbidden 403; disabled service 503; auth throttling 429. No public records endpoint.

## Import and export

JSON backup is `{schemaVersion: 2, records: PersonalRecord[]}` (up to 10000 records and 20 million input characters). Export is plaintext; keep private. Import preview merges only new records, checks local identity, normalized kind/title/year and provider identity; tombstones reserve IDs and differences are skipped, not automatically merged. CSV headers require title, kind (movie/tv), optional year, rating, status, watch_date, notes. XLSX supports standard title/kind worksheets or a separate guided legacy Name-header multi-sheet flow (up to 1,000 extracted titles, 20 visible sheets); formulas, unsafe archives/relationships and legacy XLS rejected. See [csv.ts](../src/private/csv.ts), [xlsx.ts](../src/private/xlsx.ts), [import-merge.ts](../src/private/import-merge.ts). Migration 0003 is additive and separately gated; no production execution is inferred from merge. Schema changes require reviewed ADR, compatibility tests, backup and isolated restore; do not reapply initial SQL to existing database.

TMDB search candidates may include validated `originalLanguage` (provider language code) and `originalTitle` for transient visual import matching. Neither is persisted as provider metadata; source notes and owner-entered fields remain unchanged.

The optional `annotations.rewatch` flag is strictly boolean, independent of rating/favourite/progress/history. Older records and backups omit it and are interpreted as false without rewriting stored JSON; explicit true and false round-trip through the existing v2 backup. No SQL migration.

Optional owner annotation `seriesCategory` is `drama` or `tv`, for TV records only. Missing values preserve existing records and backup/CAS compatibility. Inference uses original owner language notes or transient provider language, with explicit owner category taking precedence. No schema migration or durable provider-language write.

Optional migration 0003 creates a separate owner/provider-key summary cache (genre labels, year, language, poster reference, aggregate runtime and regular episode count; 30-day expiry). Cache reads accept at most 80 distinct IDs; upstream fills at most 24. Personal record schemas and backups are unchanged. See ADR-012 for activation and retention gates.
