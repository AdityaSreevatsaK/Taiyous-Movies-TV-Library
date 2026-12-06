# ADR-011: Signed authentication and revocable sessions

Status: owner-authorised and merged in PR #26, 6 December 2026. Supersedes historical 24-hour session and login-attempt allocation descriptions. No new migration.

## Decision

Use independent owner-scoped HF OAuth with signed short-lived state, domain-separated PKCE, browser-bound HttpOnly cookie and one-time consumption of verified owner state. No D1 write at login initiation. Provider codes are single-use. Reject invalid/expired signed session cookies before D1; valid signed eight-hour cookies still require a matching hashed server-side session. Use bounded isolate-local authentication throttling; this is not distributed protection. Revoke one or all owner sessions with CSRF checks. Known expiry/rejection locks the UI, retaining pending drafts only in the current tab until same-owner recovery. Sign-out-all with drafts locks rather than discarding them.

## Release and compatibility

Old sessions are invalidated once by the versioned session format; sign in again. Existing oauth_attempts schema is reused for consumed verified state, verifier column blank. No personal record rewrite or D1 migration. Workflow actions pinned to immutable revisions; redacted Git history scan and both dependency audits required. Expanded anonymous production smoke verifies denied mutations and invalid callback. See [security](../SECURITY.md) and [release evidence](../RELEASE_CANDIDATE.md).

## Residual risk and rollback

Edge Access/rate limits, MFA, historical deployments and real recovery require operator access. Offline revocation is not visible until reconnect/known expiry. Roll back via verified previous code only after assessing security regressions; never restore over real records without owner approval and isolated restore. A rollback may require sign-in again. Real owner callback is not certified by synthetic tests.
