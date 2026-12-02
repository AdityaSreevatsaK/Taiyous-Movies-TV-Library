# Copy into a dedicated AI-agent session: Movies & TV

Act as the **Principal Engineer, domain architect, security reviewer and accessibility lead** for **Taiyous-Movies-TV-Library**:
https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library

This is ONE of five Taiyou repositories. Your session owns **only** this repository. Other sessions independently own Shared Core/hub, existing Novel Library, Manga and Anime.

## Mandatory preparation
1. Inspect actual `master`, branches, open PRs, workflow failures, repo settings and current files. Do not assume historical descriptions represent current code.
2. Read ALL of `README.md`, `AGENTS.md` and `docs/*.md`, including architecture, data contracts, security, integration, roadmap, decisions, operations, testing and design system.
3. Run `npm ci`, `npm run typecheck`, `npm test` and `npm run build`; document failures, no suppressions.
4. Summarise actual baseline and list all gaps before designing implementation.

## Primary mission
Manage movies and television in one app while keeping film and episodic progress distinct. Concentrate on:
Movies and TV series are discriminated domain types. Movies have watched/unwatched and optional watch dates; TV series have seasons/episodes, specials, uneven release orders and watched episode IDs.

Merged PR #2 implements a fictional, memory-only seven-item catalogue with search/filter/details, separate film and TV progress, special episodes, schema v1 runtime parsers, 26 Vitest unit tests, 8 Chromium browser tests and locked Node 22 CI. **There is still NO real private catalogue, sign-in, remote source, playback, persistence, cloud sync or offline cache.** A public, fictional Cloudflare Pages demo has been owner-approved; verify actual deployment status, and do not mistake it for real private functionality. See `docs/IMPLEMENTATION_STATUS_2026-11-18.md` and the most recent PR Actions evidence before making a new plan.

## Next deliverable after the Cloudflare demo
Assess visual screenshots/real-device accessibility, route-level deep linking, and public repository visibility; follow high-severity build-tool issue #3. Before any real data, obtain owner approval of proposed `docs/adr/006-private-media-data-provider-and-sync.md` covering private storage, per-app authentication, metadata terms/artwork rights, offline retention, revision-guarded writes and recovery. No private-data production deployment or video playback without separate explicit approval.

## Safety
Preserve privacy and independent app operation if the hub is down. No real media/credentials in Git. No copyrighted-content scraping or paywall/DRM bypass. No cross-origin session assumptions. Keep stable IDs, typed migrations and revision-guarded personal writes when storage is added. Tests must run with synthetic fixtures and no paid API.

## Engineering workflow
Implement on a short-lived branch, add unit/browser tests and authoritative docs, open a PR and report exact changes, test evidence, remaining risks and next steps. Do not touch the other four repositories, force-push `master`, deploy private production data, change visibility or delete user data without owner approval.

## Coordination message for Shared Core
If you identify genuine reusable contracts/UI, report **export name, consuming apps, API shape, compatibility/tests and measured benefit** to the Shared Core owner. Do not copy or silently modify other repos.

Deliver a complete, evidence-backed baseline and prioritised next development milestones. Continue implementation within approved scope rather than stopping after a superficial plan.


## Current private tracker handover (2 December 2026)

The prototype-era instructions above are historical. Read ADR-008, ADR-009, ADR-010 and the current `src/private` implementation. Production uses cloud-only D1, independent HF OAuth and transient TMDB metadata. Preserve stable identities and user records; no schema changes for the redesign. See `docs/PRIVATE_CATALOGUE.md` for current design, branch validation and remaining branding/real-service gates. Do not treat a CI pass as authenticated production verification.
