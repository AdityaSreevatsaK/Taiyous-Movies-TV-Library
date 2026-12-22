# Architecture and ownership boundaries

## Current production

React 18/TypeScript/Vite on Cloudflare Pages, with same-origin Functions. Root and legacy /private serve the authenticated shell; stable deep links are handled by the SPA. The seven fictional works are dev-only at /__demo. The shared Hub is navigation only, not a backend or identity dependency.

```text
Browser: authenticated in-memory catalogue, revision-aware drafts
  -> /api/private/* (Pages Functions)
     -> Hugging Face OAuth: independent owner identity, state/PKCE
     -> Cloudflare D1 TV_DB: private records, consumed state, hashed sessions
     -> TMDB: on-demand search, details, credits and restricted artwork
Browser: allowlisted scenic images (Unsplash), no referrer or title sent
```

## Modules and contracts

- `src/main.tsx`, `src/private/PrivateApp.tsx`, `library-routes.ts`: shell, pages, safe return route and navigation.
- `src/domain/`, `src/private/records.ts`, `csv.ts`, `xlsx.ts`, `guided-import.ts`, `GuidedImport.tsx`, `import-merge.ts`: validated record identity, imports/exports and duplicate checks.
- `src/private/cloud.ts`, `sync.ts`, `d1.ts`, `client.ts`: in-memory drafts, idempotent retry of latest operation, CAS and conflict reconciliation. No durable local records. `drafts.ts` separately holds unsaved form text by title, form and field for the current account, in memory only. D1 supports legacy 20-row pages and opt-in 100-row pages bounded to approximately 2 MB; UI displays a continuous shelf.
- `functions/api/private/[[route]].ts`, `src/private/server.ts`, `auth-state.ts`: owner-only server boundary, signed eight-hour session plus hashed D1 lookup, one-time verified owner state, bounded auth throttle, origin and mutation headers.
- `tmdb.ts`, `enrichment.ts`, `catalogue-metadata.ts`, `use-tag-genres.ts`: bounded transient catalogue index, up to 24 identities per authenticated summary request (six first for large cold loads), up to four upstream lookups per batch, 15-minute/512-entry isolate memory cache of provider-only summaries. `Artwork.tsx` renders supplied poster paths and never fetches details. Tags reuse summaries; full details and cast only on title opening. The optional gated D1 index stores only expiring summaries, never full details or personal annotations; see ADR-012. Cache-only reads hydrate up to 80 linked keys without provider requests.
- `OrganiseTitle.tsx`, `AddTitleDialog.tsx`, `LibraryHeader.tsx`, `LibraryToast.tsx`, `themes.ts` and scoped CSS: Novel-inspired presentation.

See [data contracts](DATA_CONTRACTS.md) for fields and endpoints, [security](SECURITY.md) for trust boundaries and [operations](OPERATIONS.md) for configuration. No streaming, shared runtime, cross-repo auth, durable offline editing or global atomic title uniqueness across concurrent independent IDs. Legacy episode data remains but the detail UI displays season counts only.

## Release boundary

Git-connected master deploys to Cloudflare independently of CI. Required checks include locked dependencies, two audits, redacted secret scan, build and asset budgets, synthetic unit/integration/Chromium tests and Firefox/WebKit scrollbar tests. Anonymous production smoke verifies entry fingerprint, shell headers, read and mutation denials and invalid callback. Actual owner sign-in, real provider responses and restore remain operator acceptance.

Confirmed imports stage validated records atomically in tab memory, then use up to four distinct-key CAS writes via CloudLibrary.flush. The import reuses its fresh initial pull; exact clean CAS acknowledgements verify a successful initial batch without a redundant catalogue download. Incomplete or retried writes retain full reconciliation. Progress is session-local and counts exact clean acknowledgements. Existing operation IDs and conflict/retry semantics are unchanged.

For continuous catalogue shelves and language filters, the unlocked client builds one transient index of all linked provider identities using the existing 24-key summary endpoint (four upstream workers). Route and filter changes reuse it. No provider languages are written to personal records; optional cache retention is separately gated, and explicit category overrides are owner annotations only.

Ordinary personal edits to a clean existing record use one session check and one revision-checked POST, with no full-catalogue reads. The returned identity, revision and exact value are validated before a saved toast. Stale revisions produce conflicts; lost acknowledgements retain the pending operation ID. Manual/reconnect sync and edits requiring reconciliation retain full pulls. Clean periodic refreshes are read-only, do not lock controls, and yield to foreground operations. Pending writes use bounded four-key workers. No authentication or data contract is changed.

`watch-time.ts` computes minute totals without double-counting rewatches; Analytics formats 24-hour days (up to two decimals) and exposes hours/minutes on hover/focus. Source `package.json` declares React 18.3, TypeScript 5.9, Vite 6.4, Vitest 5.1 and Playwright 1.56 ranges; the committed lockfile is authoritative for exact versions. No shared runtime, extra provider or server package dependency was added in PRs #40–43.
