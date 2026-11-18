# Movies & TV Data Contracts, Identity and Migration

**Current PR #2 implementation:** `src/domain/types.ts`, `src/domain/validation.ts` and `src/domain/progress.ts`. The v1 contract is implemented as an in-memory parse/serialise boundary with strict tests. **There is no deployed persisted schema, user data or migration yet.**

## Core entities
MovieEntry, TelevisionEntry, VideoEntry, MovieProgress, TelevisionProgress
Movies and TV series are discriminated domain types. Movies have watched/unwatched and optional watch dates; TV series have seasons/episodes, specials, uneven release orders and watched episode IDs.

## Stable identity
Use immutable opaque IDs scoped to this media kind; never use mutable titles, list positions or episode labels as keys. Keep external provider IDs in optional source/provenance records rather than replacing local IDs. Preserve aliases, rename history and canonical IDs when imports change.

## Ownership of fields
- **Public descriptive metadata:** title, alternative names, genres, release information and licensed artwork references; verify provenance and terms.
- **Private personal data:** ratings (integer 1–10; absent means unrated), annotations, tags, watch/read state, custom collections and updated timestamps. This must never be published to static bundles.
- **Protected asset references:** images or files, manifests, checksums, rights/provenance; do not use arbitrary remote URLs as trusted assets.
- **Sync metadata:** opaque revision, updatedAt, tombstones, origin/device identifier if required and conflict records, separate from display data.

## Versioning and validation
The proposed v1 **catalogue document** is `{schemaVersion: 1, entries: VideoEntry[]}` and the proposed independent **progress document** is `{schemaVersion: 1, progress: VideoProgress[]}`. Every entry/progress record has its own `kind: 'movie' | 'tv'` discriminator; identity is namespaced `kind:localId`, not title/provider ID. `MovieProgress` has `watched`, `status`, optional ISO watch dates and `updatedAt`; `TelevisionProgress` has `watchedEpisodeIds`, explicit status and `updatedAt`. Source metadata IDs and artwork provenance are separate fields and must not replace local IDs. The runtime parser rejects unknown fields and future schemas, invalid types/dates/IDs, duplicate movie/TV identities, duplicate season IDs and duplicate episode IDs across a series. `serialize*Document` validates first. Unknown watched IDs from a changed provider catalogue are retained but **not counted as known watched episodes**. Future private persistence must add server-side revisions, version-to-version migrations, approved backups, access control and tested restores; it does not exist today.

## Progress and edge cases
A film is watched as one work; TV progress is a set of watched episode IDs. A shared 'last position' field cannot represent both correctly.
Maintain atomic record-level updates when multiple devices edit; compare remote version before write. Support 'unrated', unknown episode count, missing chapters, deleted records, stale local caches, out-of-order updates and offline divergence. Do not infer an irreversible completion event from a title match.

## Storage contract
Keep private viewing history distinct from public metadata; record source and attribution for imported metadata/artwork.
Shared Core's `MediaIdentity` is a potential exchange boundary, not a replacement for this repository's current types. Do not import the Novel Library's 24-character EPUB hashes into movies & tv as a universal ID format.

## Privacy and deletion
Distinguish reversible removal from a shelf, clearing an offline cache, soft-deleting personal metadata and permanent deletion of originals. Permanent deletion requires explicit owner action, confirmation of affected objects, backups and a tested recovery path. Never cascade across other media repos.

## Next schema work
Proposed runtime parsers, fixtures and negative tests now exist in PR #2. Next: approve ADR-006, design authenticated per-record revision-guarded storage and provider attribution/licensing; add controlled version migration with immutable backup/restore tests, intentional offline policy and error handling. This branch renders fictional fixtures only; no private data is connected.
