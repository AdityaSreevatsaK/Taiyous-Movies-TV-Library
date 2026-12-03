# Taiyou's Movies & TV Library

A responsive **films and television tracker** with a shared catalogue UI and two **distinct** personal progress models. The production library is private and cloud-backed. The seven fictional works remain only in a local development test fixture.

> **Current implementation:** `/` and the backward-compatible `/private` path both open the owner-authenticated, cloud-only personal tracker, with independent Hugging Face OAuth, Cloudflare D1, revision-guarded synchronisation and transient TMDB metadata. It is not a streaming service. See [private catalogue](docs/PRIVATE_CATALOGUE.md) and [ADR-009](docs/adr/009-cloud-only-library.md), [ADR-010](docs/adr/010-transient-provider-metadata.md).

## Features
- Film cards and TV series cards, separate progress and stable local IDs.
- Search by title and alias; filters by media type, genre and status.
- Film watched/unwatched transition, optional watch date and status.
- TV season and special episode checklists, checked by immutable episode ID. Never infer series completion from the episodes currently listed.
- Poster-first catalogue, transient TMDB artwork, guided matching, four themes and mobile-friendly controls.
- Strict, versioned runtime validation and serialisation for public metadata and separate optional progress documents, with bounded field sizes.
- Safe fictional fixtures, pure progress helpers and unit tests.

## Quick start
Requires **Node.js 22** and npm. No external service/API key is needed.

```bash
git clone https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library.git
cd Taiyous-Movies-TV-Library
npm ci
npm run typecheck
npm test
npm run build
npm run check:bundle
npx playwright install chromium
npm run test:e2e
npm run dev
```

## Project structure
```text
src/
  App.tsx                      Demo-only catalogue and detail UI
  styles.css                   Responsive accessible styles
  data/catalogue.ts            Seven entirely fictional records
  domain/types.ts              Film/TV metadata and progress contracts
  domain/validation.ts         Runtime schema v1 parsers/serialisers
  domain/progress.ts           Immutable film and episode transitions
  domain/filters.ts            Query and status/genre selection
  domain/*.test.ts             Synthetic boundary/regression tests
docs/
  adr/                         Future storage/auth/provider decision
  SHARED_CORE_INTERFACE_PROPOSAL.md
  IMPLEMENTATION_STATUS_2026-11-18.md
  ARCHITECTURE.md etc.         Architecture, security and operations
.github/workflows/ci.yml       Locked install, typecheck, tests, build
```

## Privacy and identity
Movie and TV entries use a `kind` discriminator. Local IDs are opaque, stable and namespaced by kind. Provider source IDs and artwork provenance are separate. Film progress stores watched state and dates; TV progress stores watched episode IDs. **Never infer TV completion** from a partial catalogue. Version 1 is a proposed import/export schema, **not** a deployed storage format.

The Hub in [Shared Core](https://github.com/AdityaSreevatsaK/Taiyous-Shared-Core) is optional. This application never reads the Novel Library's Hugging Face OAuth session or dataset, and does not change any sibling repositories.

## Engineering and governance
Read [AGENTS.md](AGENTS.md), [CONTRIBUTING.md](CONTRIBUTING.md), [the domain contracts](docs/DATA_CONTRACTS.md), [security](docs/SECURITY.md), [testing](docs/TESTING.md), [the operations runbook](docs/OPERATIONS.md), [roadmap](docs/ROADMAP.md) and [session handover](docs/SESSION_HANDOVER_PROMPT.md).

Open a feature PR against `master`; do not merge without successful executed checks and review. Private storage, authentication, metadata provider licence, offline support and any deployment require an approved design and security review. No protected-video scraping, DRM bypass, downloaded film/episode assets or unlicensed embedded players.

## Run locally or open the private library

- **Local:** run `npm ci && npm run dev` and open the URL printed by Vite, usually `http://127.0.0.1:5173`. The fictional development fixture is available only at `/__demo` in the Vite dev server.
- **Cloudflare Pages production:** [https://taiyous-movies-tv-library.pages.dev/](https://taiyous-movies-tv-library.pages.dev/) after the Git-integrated project has been created and its deployment succeeds. Settings: React (Vite), `master`, `npm run build`, `dist`, repository root, `NODE_VERSION=22`. See [deployment and rollback guide](docs/DEMO_PREVIEW.md). The root serves the authenticated personal catalogue. Unauthenticated visitors see the sign-in screen; no public catalogue or video player is shipped. Connected pushes to `master` automatically deploy.

## Release candidate

See [release evidence and remaining acceptance](docs/RELEASE_CANDIDATE.md). The private cloud-only application is feature-frozen; v1.0 final requires owner acceptance. See [current operations](docs/OPERATIONS.md) for production and rollback.

## Synthetic browser previews
The browser CI job captures **390px mobile** and **1280px desktop** screenshots of the fictional demo, uploading them as a GitHub Actions artefact on successful runs. These are non-production screenshots without personal media or data. Look at the latest successful PR workflow artefacts to review the visual layout.
