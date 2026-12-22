# Security, Privacy and Content Rights

## Threat model
Assets: private catalogues, personal viewing/reading history, owner credentials, authentication sessions, private media assets, and revision-controlled synchronisation. Threats: unauthorised read/write, cross-site script injection via metadata, leaked API keys, CSRF, SSRF through remote asset fetches, archive traversal, corrupted caches, conflict-driven data loss, careless deployment logs and malicious third-party media.

## Trust boundaries
1. Public browser code is **not secret**, even if the GitHub repo is private. No tokens in Vite `VITE_*`, JavaScript bundles, localStorage, screenshots, source maps or CI logs.
2. The deployed Pages Functions API is a separate trust boundary. Session validation, owner checks and input validation occur server-side; the public SPA is not an access gate.
3. Private cloud storage must enforce both access and object-level authorisation. The Novel Library's Hugging Face OAuth session is for its own origin and MUST NOT be assumed to provide shared SSO.
4. Importers treat all files, tags, titles and provider responses as untrusted.
5. Offline caches are accessible to browser users on that device; do not claim device encryption unless implemented.

## Domain-specific controls
No embedded or proxied untrusted video by default, no DRM circumvention, and no unverified artwork hotlinks or secret-bearing streaming URLs. Respect metadata provider terms.
Films and TV must not share an ambiguous progress format. No scraping protected video services or claiming licensed playback before integrating authorised sources.

## Mandatory controls for private data
- An approved session design with CSRF protection on mutations, Secure HttpOnly cookie where appropriate, server-side owner revalidation and per-app scope.
- Schema validation, max object/payload sizes, allowlisted content types, rate/size/concurrency limits and strict path handling.
- Revision-guarded writes, non-destructive reconciliation, tombstones, backup/restore and two-device collision tests.
- User-facing warning before permanent deletion; no browser-only owner enforcement.
- Content-Security-Policy, safe metadata rendering, outbound URL validation, sanitised filenames and precise error messages without secret leakage.
- Dependency audit, secret scan, licence/provenance validation and accessibility review.

## Incident handling
If data exposure, missing originals or a secret leak is suspected: stop writes/deployments, preserve safe logs, rotate affected secrets, revoke sessions, audit revisions, restore from verified backups and document the event. Do not hide a security incident to keep a CI run green.

## Data rights
Use only user-owned, authorised or appropriately licensed media and metadata. Keep origin attribution and honour providers' terms and usage quotas. AI-generated test fixtures must be clearly synthetic. Never deploy copyrighted content to a public asset directory.

## Security tests
Unit tests for malicious strings, invalid IDs, malformed manifests and boundary values. Integration tests for unauthorised reads/writes, expired credentials, CSRF, conflict rejection, failed uploads, rollback, and offline cache eviction. Do not run private integration tests in public CI without isolated disposable fixtures.


## Resolved development-tooling advisory (29 November 2026)

[GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf) was withdrawn on 18 November 2026 because the reported behaviour was determined not to be a security issue. The locked dependency tree has not been downgraded or modified to suppress the audit. Both production and full dependency audits reported zero vulnerabilities in [PR #6 run 46182906590](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/46182906590). Full npm audit is now a required CI step. Continue to avoid exposing Vite to untrusted networks and recheck advisories before release. This is historical advisory evidence; see RELEASE_CANDIDATE.md for the current release and outstanding checks.

## Login initiation hardening

The login endpoint rejects browser Fetch Metadata indicating cross-origin initiation or non-navigation requests before creating OAuth state. Same-origin navigation, address-bar navigation and clients without Fetch Metadata remain supported. This defence is not a bot rate limiter; Cloudflare edge rate limiting remains an operator-level option. The provider callback continues to validate its one-time state and PKCE.

When a browser navigation to the callback fails, the server redirects to the fixed path /private with one of six allowlisted codes (`sign-in-failure.ts`). Provider error text and parameters are never copied, no destination is taken from the request, and the client ignores unknown codes. Requests that are not navigations keep the JSON status response.

## Release candidate response hardening

OAuth JSON reads are capped at 64 KiB; TMDB search at 1 MB and details/seasons at 2 MB. Streaming limits apply even when Content-Length is missing or misleading; rejected bodies are cancelled. These are resource guards, not proof of provider correctness. No new dependencies or authentication weakening. Edge bot rate limits and real account acceptance remain separate operational considerations.

## Security hardening (December 2026)

OAuth login initiation is stateless: HMAC-signed ten-minute HttpOnly state and a domain-separated PKCE verifier bound to origin, client, owner and nonce; no D1 allocation before owner verification. Provider codes are single-use, and the existing OAuth table atomically records consumed verified owner states, without retaining the verifier. A bounded isolate-local auth throttle is best-effort, not a distributed or DDoS guarantee. Cloudflare Access for production and preview hostnames is still recommended; monitor quota and use edge rate limiting where supported. No schema migration. Session hashes are versioned, invalidating old sessions on release; new sessions expire after eight hours. Owner-only POST logout-all revokes all owner sessions; CSRF checks still apply. Known expiry and server rejection hide the private UI, with unsaved edits retained only in the tab for recovery after same-owner reauthentication. Unsaved form text is held in memory, unmounted while locked, and cleared on sign-out or a detected account change. Offline revocation cannot be detected before reconnection or known expiry. GitHub workflow actions pinned to immutable SHAs, and redacted Gitleaks history scan gates browser CI. No findings are to be printed unredacted, suppressed indiscriminately, or committed. Historical deployment review, provider account MFA, Cloudflare Access and recovery remain operator actions. Personal tag and collection URLs still appear in browser history and possibly platform logs; avoid sensitive labels. Referrer policy prevents forwarding paths to external sites.

Session cookies additionally carry a domain-separated HMAC and expiry. Fabricated or expired cookies are rejected before any database read, while valid cookies still require a matching hashed D1 session. Revocation with pending edits locks the tab rather than preventing emergency revocation or discarding drafts.

## Current verified evidence and residual exposure

See [ADR-011](adr/011-session-and-auth-hardening.md) and [release evidence](RELEASE_CANDIDATE.md). PR #26 established the security baseline; PR #43 master CI and canonical anonymous live smoke also passed (see linked release evidence). Initial disabled readiness and legacy activation probes failed; real owner sign-in after deployment is unverified. Do not equate a passed anonymous smoke, redacted reachable-history scan or dependency audit with a penetration test, proof of no historical credential exposure or complete security. Public source/SPA, route names and external scenic asset requests are not private record storage. Tag/collection labels are present in user-selected URLs and the temporary return route; avoid sensitive labels. Fixed scenery URLs carry no title or local ID and use no-referrer; the CDN can still observe ordinary network request metadata. Actual account protection, Cloudflare edge limits/Access, old deployment visibility and isolated restore require operator verification.

Startup OAuth uses one top-level navigation attempt per tab when the existing session returns 401, with explicit sign-out suppression and fallback. No server session lifetime, ownership, CSRF or token handling changes. Public bulk preparation is metadata-only and never writes D1; personal lists must remain local or in the authenticated application.

Catalogue summary reads use the same authenticated owner boundary and private no-store response headers as other metadata endpoints. Only bounded provider identities are accepted, not arbitrary URLs. Server memory contains public provider-only validated provider-only summaries (including aggregate runtime/count) (15-minute TTL, 512 entries); no credentials, owner data, private catalogue or image bytes are cached there. No persistent browser cache; the separate optional database summary cache below is disabled unless explicitly approved.

The optional summary cache (ADR-012) is separately gated and owner-scoped, with strict provider identities, bounded read/write SQL, validation, private no-store HTTP responses and expiry. It retains no personal record values, credentials or image bytes. Anonymous reads must fail before D1/provider access. Physical purge on inactivity and licence termination is operational; no automatic TTL is claimed. Browser storage and CAS remain unchanged.
