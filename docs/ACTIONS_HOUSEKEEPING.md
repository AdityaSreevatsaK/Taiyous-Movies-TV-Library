# GitHub Actions housekeeping

Inventory on 21 December 2026 IST at master `7ea9b9bd8698c199708acf0de648beb6cc9d745b`. Paginated API returned 200 distinct runs and 116 distinct artefacts, totalling 448,771,114 bytes (448.77 MB decimal). All listed artefacts were unexpired; observed expiry was 90 days. Cache inventory, repository-wide retention and branch-protection administration were unavailable through the connector; actual cache bytes and billing are unknown.

| Artefact | Count | Bytes |
| --- | ---: | ---: |
| Successful synthetic previews | 104 | 394994525 |
| Browser failure diagnostics | 12 | 53776589 |
| Total | 116 | 448771114 |

Reviewed allowlist: 112 expendable artefacts, 424485613 bytes. Preserve newest master preview and three recent failure diagnostics, plus current/open PR evidence on execution. Seven superseded bootstrap/scaffold runs are candidates only, with no attached artefacts permitted. Preserve the latest bootstrap success, scaffold success and latest scaffold failure, all 7 historical readiness/activation/preview runs, and every canonical CI/live smoke run. Actual deletion and billing reclamation not yet verified. Never represent candidates as reclaimed bytes.

## Workflow disposition

Retain Verify Movies and TV (150 historical runs), Live library smoke (33), and manual Prepare bulk library import (no observed runs). Retire three initial workflow definitions (disabled readiness: 2 runs; activation: 3; fixed disabled preview: 2, branch absent). The original scripts and historical evidence remain; the disabled-only and non-navigation OAuth probes are not appropriate enabled-production gates. Bootstrap lockfile and scaffold (3 and 7 runs respectively) already absent from current source. Keep exact required quality, secret and browser jobs, all browser engines, audit, build and live smoke; no changes to Cloudflare Git deployment, branch protection or application code. Retained concurrency already cancels superseded CI/smoke; bulk preparation serialises its job. Remove automatic npm cache writes from three jobs to avoid new storage accumulation; measure CI duration if revisiting. No new paid services, schedules or elevated permanent workflow permissions.

## Retention

Successful PR previews: 1 day, optional; no routine master upload. Browser failure diagnostics: 7 days, optional; upload failure cannot hide a genuine failed test or fail otherwise green checks. Manual public import output: 1 day and mandatory for successful delivery. No deployment artefact is necessary: Cloudflare builds from Git. Preserve actual rollback/recovery/security evidence and avoid putting private data in Actions. A longer retention requires documented need.

## Guarded cleanup (operator)

No deletion endpoint or cache management is exposed by the current connector. For explicit owner-authorised housekeeping only, a reviewed temporary branch workflow may use the native, short-lived repository GITHUB_TOKEN with Actions write and contents read, a fixed allowlist and no external credentials. No standing write workflow is permitted; remove the temporary definition after execution and verify the result. The same script is available for an authenticated local operator. The reviewed fixed-ID manifest and script perform a dry-run by default; use authenticated GitHub CLI with narrowly scoped Actions write access and Node 22, from the reviewed source checkout:

```sh
node scripts/actions-housekeeping.mjs
node scripts/actions-housekeeping.mjs --apply
gh cache list --repo AdityaSreevatsaK/Taiyous-Movies-TV-Library --limit 100
```

The script rechecks exact name, size, timestamp, source run/head and age, completion, open PR heads, and protects the latest master preview. It refuses unknown artefact names or unreviewed IDs and removes only the exact seven obsolete run IDs if completed and artefact-free. It does not delete caches, private records, protected release evidence or arbitrary workflow runs. A failed API call stops further deletion; counts reflect only successful responses and a fresh inventory. If the inventory changes, do not broaden the allowlist automatically. Inspect cache keys and last use separately; delete only confirmed redundant caches with `gh cache delete <cache-id> --repo AdityaSreevatsaK/Taiyous-Movies-TV-Library`. Do not use all-cache or all-run deletion. Check repository settings and actual billing separately; historical retention settings cannot be changed retroactively through workflow edits.

## Standing responsibility

At material release/CI change and periodic maintenance, inspect current workflows, runs, artefacts and caches with pagination, open PRs and required checks; preserve rollback, recovery and audit evidence. Record before/after counts, bytes, IDs, retention, actual CI and deletion outcomes, and access gaps. No paid capacity, broad permissions, scheduled destructive jobs or deletion of essential records. A one-time owner-authorised, fixed-ID cleanup job must be isolated, reviewed and retired; never use it for cross-repo or arbitrary-input deletion. Reconcile material findings with the Engineering Control Centre under its existing scoped PR/CI process.
