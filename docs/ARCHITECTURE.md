# Architecture and Ownership Boundaries

## Current private tracker (2 December 2026)

The dated PR #2 demo architecture below is historical. Production has an independent Hugging Face OAuth session, same-origin Cloudflare Pages Functions, D1 `TV_DB` with revision-guarded personal records and cloud-only editing. See ADR-008/009/010. Private navigation, poster-first catalogue and dedicated record editing are presentation changes, with no schema or data migration. Search and viewport-adjacent poster requests hold provider information only in memory and use authenticated, bounded same-origin routes. No provider artwork is committed or persistently cached. Explicit TMDB linking preserves the existing local identity and personal fields. The public demo remains separate.

## System context
```text
Personal Hub (apps/hub, in Shared Core)
  ├─ navigates to existing independent Novel Library
  ├─ optional link to this Movies & TV application
  └─ other independently deployed applications
                 |
                 v
Taiyous-Movies-TV-Library (THIS REPO)
  ├─ presentation and responsive catalogue UI
  ├─ movies & tv domain entities and pure selectors
  ├─ future application use cases and repository ports
  ├─ future private storage + authorisation adapters
  └─ future offline cache and sync (NOT IMPLEMENTED)
```

**Ownership:** no runtime backend call to the hub is required. The hub is merely a route selector; if it is offline, this application still runs. Shared Core code may eventually be consumed as versioned packages, never as a mutable sibling-repo source import.

## Current implementation vs intended shape
Current on merged PR #2: `src/domain/types.ts` defines distinct MovieEntry, TelevisionEntry, MovieProgress and TelevisionProgress; `src/domain/validation.ts` validates and serialises a strictly bounded schemaVersion 1 catalogue and independent progress documents. `src/domain/progress.ts` handles immutable film and episode state, including specials and unknown episode IDs; `src/domain/filters.ts` combines search, kind, genre and status filters. `src/data/catalogue.ts` contains seven **fictional demo works only**. `App.tsx` provides responsive interactive catalogue/detail views with **memory-only** progress that resets on reload. Node 22 CI executes typecheck, unit tests, build, production dependency audit, bundle budget and Chromium smoke tests. There is **no** private catalogue adapter, cloud API, authenticated account, provider metadata/artwork import, player, tracking persistence, transcoder or deployed backend.

Intended components (do not treat them as shipped):
1. **Domain:** stable media identities, MovieEntry, TelevisionEntry, VideoEntry, MovieProgress, TelevisionProgress, validation, read-only selectors, progress transformations.
2. **Application:** explicit commands/queries such as Add, UpdateMetadata, MarkProgress, RemoveOfflineCopy, and administrative Delete, with permission checks.
3. **Ports:** `CatalogueRepository`, `ProgressRepository`, `AssetRepository`, `AuthSession` abstractions, each with cancellable, typed results and errors.
4. **Adapters:** indexed local cache and a future private storage provider chosen after design review.
5. **Presentation:** responsive cards, details, progress, collections, search, settings, empty/error/offline states.
6. **Cross-media integration:** optional shared UI/contracts; no direct access to the novel app's dataset, cookies or internal browser storage.

## Domain requirements
Movies and TV series are discriminated domain types. Movies have watched/unwatched and optional watch dates; TV series have seasons/episodes, specials, uneven release orders and watched episode IDs.

## Operational boundaries
Never ship a public build containing tokens. Prefer same-origin server functions and HttpOnly, Secure sessions where authentication is implemented. Restrict allowed origins, use CSRF controls for mutating endpoints and plan for OAuth redirects that do not share cookies across unrelated pages.dev hosts. For local-first operations, record revision tokens and reconcile conflicts explicitly; never use blind overwrite.

## Performance principles
Virtualise very large lists; decode media lazily; cap concurrent requests; back off failures; avoid state updates on every scroll tick; cache only assets that the user explicitly chooses for offline. Document performance budgets and measure with browser tooling before changing them.

## Deployment
The owner authorised creation of a standalone **public Cloudflare Pages synthetic demo** at the expected origin `https://taiyous-movies-tv-library.pages.dev/`. The Git repository has no private server-side Functions, storage or secrets. After the Cloudflare Git project is connected by the owner, pushes to `master` automatically build and publish `dist/`. GitHub Actions remains a separate CI gate, and the public demo must never contain private catalogue records. See `docs/DEMO_PREVIEW.md` for exact settings and rollback; a live URL must be verified separately. Future private production features require explicit security design, secrets, owner consent and restore testing. Do not copy Novel Library's deployment workflows.

## Architecture review checklist
Does each API preserve the identity/progress semantics? Can the app run if the hub is down? Does it expose private data in client bundles or public files? Are cross-origin auth assumptions explicit? Are destructive changes reversible? Are tests and rollback specified? If any answer is unclear, write an ADR before code.

## Single production application

The historical public demo is now a Vite-development-only fixture. Production root and legacy `/private` render the same protected tracker. OAuth callback and private API routes are unchanged. Appearance preferences are a device-local palette ID, independent of the authoritative D1 records and Hugging Face owner session. No runtime dependency on sibling libraries.
