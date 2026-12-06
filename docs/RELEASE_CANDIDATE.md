# Release evidence and remaining acceptance

## Verified production baseline: 6 December 2026

PR [#25](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/25) (unified tag presentation) merged as 6bdffdfa9bc16ce205509c7db9baa23f87e1eab4; [master CI](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/47664123423) and [live smoke](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/47664123414) passed.

PR [#26](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/26) (security) combined tested head 78354c090f4d9320d2bddcdcbe6f5aa9dcabe777, [CI run 47664284556](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/47664284556): 87 unit/integration and 50 browser tests passed (8 demo, 42 private); zero reported vulnerabilities in both npm audits; redacted Gitleaks scan 46 commits, no leaks detected; JS 260883/400000 bytes and CSS 68870/70000 bytes. Synthetic visual previews reviewed. Merged as e001831ea89994fc907739078dd166f53bf222de. [Master CI 47666211246](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/47666211246) and [live smoke 47666211229](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/47666211229) succeeded. The latter verified deployed entry fingerprint, shell headers, seven anonymous read denials, three mutation denials and invalid callback. No owner records accessed.

## Other workflow results: not all checks were green

- [Initial production readiness 47666211165](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/47666211165) failed because its disabled-only contract expects HTTP 503 but the enabled service returns 401. Workflow-file pinning triggered this historical check again. Do not disable production to make it pass.
- [Production activation smoke 47666211127](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/47666211127) denied anonymous reads as expected but failed login initiation with HTTP 403. Its Node fetch is not a browser navigation; the application's Fetch Metadata guard rejects non-navigation requests. This is consistent with the failure, not proof of the exact live response headers or a working real OAuth flow. The probe needs correction and owner browser acceptance is still required. Do not relax the login guard or mask the failure. Current canonical live smoke does not initiate OAuth.
- Disabled preview smoke is a historical initial-foundation workflow. See [operations](OPERATIONS.md) for workflow scope; no workflow was deleted or disabled as part of documentation reconciliation.

## Remaining owner acceptance

Previous owner feedback confirmed sign-in, film artwork, four palettes and acceptable responsiveness before the security release. New sessions require reauthentication. Verify actual owner login, real linked poster/credits/genres, two-device sync, export/isolated recovery, device usability and edge controls. CI is synthetic; no guarantee of complete security, WCAG, real provider availability or D1 restore. No v1.0 final label until accepted. See [roadmap](ROADMAP.md).

Historical baselines and feature PRs are in Git and [changelog](../CHANGELOG.md); do not substitute the older PR #14 release evidence for this revision.
