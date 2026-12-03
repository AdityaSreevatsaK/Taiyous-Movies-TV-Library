# Architecture and Ownership Boundaries

## Current architecture
Independent React 18/TypeScript/Vite frontend on Cloudflare Pages. Root and legacy /private render the same owner-authenticated personal tracker. Local development-only /__demo contains seven fictional records. The hub is navigation only; no sibling runtime or shared-session dependency.

```text
Browser (in-memory records, local palette preference)
  -> same-origin Pages Functions
     -> Hugging Face OAuth (owner subject, PKCE, one-time state)
     -> Cloudflare D1 TV_DB (private records, revision CAS, hashed sessions)
     -> TMDB (authenticated transient search/details/poster proxy)
```

Personal records v2 combine a stable local identity, distinct movie/TV progress, owner annotations and viewing history. Provider IDs are references only. Metadata and artwork are fetched on demand, not durably cached. No streaming or playback. See ADR-008/009/010 and DATA_CONTRACTS.md. Revision conflicts preserve both versions; explicit completion is separate from episode progress. Owner-controlled import and export preserve existing local records and tombstones.

## Boundaries and performance
Server-side origin and owner checks, Secure HttpOnly cookies, CSRF checks on writes, bounded input and upstream payloads, safe fixed provider routes, no secrets in browser builds. Catalogue pages hold 24 cards, artwork requests are viewport-adjacent and capped at four concurrent metadata calls. Memoised selectors, one read-only catalogue pull per refresh and explicit write reconciliation reduce repeated work. No global atomic uniqueness guarantee for concurrent independent title IDs. No durable offline data.

## Deployment and release
Cloudflare Git integration deploys master. GitHub CI runs locked install, audits, build/budget and synthetic tests; anonymous live smoke checks release fingerprint and authentication boundaries. Actual owner session and real provider delivery remain acceptance gates. See OPERATIONS.md and RELEASE_CANDIDATE.md. Historical prototype architecture is retained in dated implementation status and Git history; do not treat that as the current release.
