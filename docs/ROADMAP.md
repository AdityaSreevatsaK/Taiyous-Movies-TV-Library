# Release roadmap

## Implemented

Owner-only D1 cloud tracker, HF OAuth, TMDB search/matching, four themes, cinematic title pages, manual additions and import/export, status/rating/favourites, read-only season overview, cast filmography links, collections, clickable tags and deep links, cloud conflict handling, floating notifications and security hardening through PR #26. See [changelog](../CHANGELOG.md), [catalogue guide](PRIVATE_CATALOGUE.md) and [release evidence](RELEASE_CANDIDATE.md).

## Outstanding verification and operations

- Owner sign-in again after security release invalidates old sessions, actual TMDB poster/credits, real cross-device synchronisation and usability.
- Investigate legacy production activation smoke HTTP 403 with Fetch Metadata compatibility; disabled-only readiness is not an enabled-service gate. See [release evidence](RELEASE_CANDIDATE.md). Do not disable auth checks or weaken guard to make the probe green.
- Cloudflare Access/edge rate limits, quotas, preview inventory, account MFA, branch protection, private backup and isolated real D1 recovery. These are not verified/applied via GitHub.
- Final owner acceptance before v1.0 label; full accessibility audit, independent penetration test and production performance metrics are not certified.

## Deferred

Regional metadata provider expansion deferred at owner request; manual entries remain available. No playback/storage of video, public catalogue, additional themes, durable offline personal records, auto fuzzy matching, empty/nested collections, internal actor catalogue, global atomic duplicate prevention, or cross-media runtime/auth integration. No schema migration, sibling changes or external settings modifications without approval.
