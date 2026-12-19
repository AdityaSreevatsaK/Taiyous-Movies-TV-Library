# ADR-010: Transient TMDB metadata

Owner approved 2 December 2026. Provider descriptions, artwork paths, genres, runtime, release dates and descriptive episode details are fetched on demand, never persisted in newly linked personal records. Selected provider reference, owner-entered identifying title/year and generic season/episode tracking slots preserve personal history. No persistent cache to expire; in-memory views are cleared on reload/clear. No schema migration. Existing personal entries are not destructively rewritten; review legacy TMDB-linked records separately. Provider approval and live attribution verification remain required.

The explicit Add selected title action accepts the displayed candidate title as the owner's chosen identifying label; optional year remains owner-entered. Backdrops, synopsis, runtime and provider counts are transient. Artwork proxy permits only fixed w342 poster or w1280 backdrop sizes, with bounded authenticated responses. No automatically persisted descriptive provider data or matching.

Cast is appended only for opened title details (TMDB credits, bounded to 24 validated names/roles and profile paths); catalogue artwork lookups omit credits. Portraits use the existing fixed authenticated image proxy and remain transient. Season data remains read-only for display; legacy personal tracking is retained unchanged.

The current title hero uses fixed allowlisted scenic images instead of TMDB backdrops; title posters and cast photos still use the restricted authenticated proxy. Live genre tag shelves are read-only transient lookups. See [catalogue guide](../PRIVATE_CATALOGUE.md). Regional provider expansion is deferred.

## Catalogue summary index refinement

Catalogue tiles no longer query full metadata independently. An authenticated read-only summary endpoint accepts up to 24 distinct movie/TV provider identities, returning only validated poster paths and genres. At most four upstream lookups run per batch. Public provider-only summaries may be reused in a bounded 512-entry server isolate memory cache for 15 minutes; no private record identifiers, session credentials, provider tokens, image bytes or personal annotations are retained there. Isolate eviction/cold starts can cause fresh provider calls. The unlocked browser session keeps an in-memory index and clears it on account/lock changes or reload; no browser persistent storage, D1 schema or backups change. Full credits/details remain on explicit title opening. No scheduled refresh. This preserves the original prohibition on durable provider storage.

**Conditional successor:** [ADR-012](012-expiring-provider-summary-cache.md) permits a separate expiring summary cache only when the provider retention and migration gates are satisfied. The personal-record prohibition, transient full details and disabled-cache default remain unchanged.
