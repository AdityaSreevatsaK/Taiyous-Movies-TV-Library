# Release evidence and remaining acceptance

## Verified checkpoint: 20 December 2026 IST

Source master [2cb3c7fd](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/commit/2cb3c7fd59f95fb25614d5ffbf43e8e6443e1162) includes [PR #43](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/43). [PR CI 50532694971](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/50532694971), [master CI 50534240433](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/50534240433) and [live smoke 50534240447](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/50534240447) all completed successfully. Master logs: 131 unit/integration tests across 30 files; 8 demo, 75 private Chromium and 4 cross-engine scroll-spine tests; both npm audits reported zero vulnerabilities; redacted secrets job passed; JS 310773/400000 bytes, CSS 69058/70000 bytes. Typecheck/build/static Cloudflare checks passed. Live smoke verifies the deployed shell fingerprint and anonymous denial/headers, not authenticated viewing data.

| Change | Evidence |
| --- | --- |
| Catalogue pages, gated cache, watch-time and Master Controls | [PR #40](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/40), [master CI](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/50523434006), [smoke](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/50523433913) |
| Single category navigation, joined tags and hero actions | [PR #41](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/41), [master CI](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/50525137798), [smoke](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/50525137742) |
| Prioritised cover metadata and responsive thumbnails | [PR #42](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/42), [master CI](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/50532606077), [smoke](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/50532606143) |
| Days display and hours tooltip | PR #43 and current checkpoint above |

All four are merged; source CI and anonymous live smoke passed at their respective baselines. The optional D1 summary cache is implemented and synthetic-verified, not confirmed active in production. No owner records accessed for these tests.

## Historical failures and lessons

- [PR #26 security release](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/26), [CI](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/47666211246), [smoke](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/47666211229) passed. Earlier owner feedback confirmed use before subsequent changes; do not infer new authenticated acceptance.
- [Disabled readiness](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/47666211165) failed on enabled service (expected 503, received 401); [legacy activation](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/47666211127) failed login initiation (403), consistent with the browser Fetch Metadata guard. Do not weaken auth or disable production to satisfy obsolete assumptions.
- [PR #40 failed CI](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/50284341533): stale Settings route label; fix tests and cover Master Controls rather than revert intended UI.
- PR #41 CSS budget failure: remove obsolete CSS, retain 70 KB cap.
- [PR #42 failed CI](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/50528403986): synthetic PNG failed actual browser decode; corrected fixtures, retained assertion; [re-run](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/50528799127) passed. Use valid image fixtures and test actual decode, not just image DOM presence.

Historical reports remain in Git. Recheck exact current head before relying on any of this evidence.

## Outstanding acceptance

Actual owner sign-in, real TMDB delivery/timing, two-device sync, isolated D1 backup/restore, production cache flag/migration and provider retention clearance, Cloudflare edge/account settings, preview inventory and physical device usability remain unverified in this checkpoint. Anonymous smoke and synthetic security tests are not penetration testing or full WCAG certification. No final v1.0 label until owner acceptance. See [roadmap](ROADMAP.md) and [operations](OPERATIONS.md).

## Documentation and Actions housekeeping

[PR #44](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/pull/44) merged as `7ea9b9bd8698c199708acf0de648beb6cc9d745b`; [master CI](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/50611785274) and [live smoke](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions/runs/50611785243) passed. For the subsequent housekeeping candidate, see [inventory and policy](ACTIONS_HOUSEKEEPING.md); historical probe scripts and cited logs are retained. No production settings or personal records changed.
