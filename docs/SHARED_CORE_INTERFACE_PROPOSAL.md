# Shared Core interface proposal: Movies & TV

> **Unimplemented historical proposal.** No shared runtime dependency or shared authentication is approved. See [current integration boundaries](INTEGRATION.md).


**Status:** Proposal for Session 1. No cross-repository code was changed; no package dependency was added.

## Candidate reusable UI primitives

- `MediaFilterBar`: presentational controlled UI only. Props: `query: string`, `onQueryChange(value)`, `kindOptions: ReadonlyArray<{ value: string; label: string }>`, `selectedKind: string`, `onKindChange(value)`, optional genre/status options. No fetch, persistence, provider-specific data or business rules.
- `MediaTile`: `title`, `subtitle`, `cover?: {src; alt; attribution?}`, `statusText?`, `onOpen` and optional accessory slot; stable accessible focus, responsive ratio and reduced-motion handling. Domain decides whether a tile is a film or a series.
- `ProgressBadge`: `label: string`, `variant: 'neutral'|'active'|'complete'|'paused'`; accessibility cannot depend on colour alone. Does **not** calculate completion.
- `EmptyCollection`: `heading`, `description`, optional `onReset`. Must never pretend a missing private catalogue is a successful empty sync.

## Boundary contracts

Exchange identity is `{ kind: 'movie'|'tv', namespace: 'movies-tv', localId: string }`, **not** provider ID or title. If Shared Core already defines a wider `MediaIdentity`, add an explicit adapter with tests rather than rewriting local domain records. The hub should link to a verified app URL only; browser apps must work with the hub offline.

MovieProgress and TelevisionProgress remain **in this repository**. There is no reusable `markComplete(media)` contract: film and episode progress are not interchangeable. Do not copy or import the Novel Library's private authentication, HF dataset, routing or secrets.

## Proof before extraction

Wait for at least two genuine app consumers. Require checked-in versioned package exports, documented CSS scoping, keyboard and 320/390/768/1280px checks, bundle-size comparison and regression tests. Keep the first adoption opt-in with a pinned version and a revert plan.
