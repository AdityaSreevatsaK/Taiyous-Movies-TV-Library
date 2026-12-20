# Contributing and AI agent collaboration

Follow [AGENTS.md](AGENTS.md) and the [documentation index](docs/README.md). This repository owns its production tracker, Cloudflare Functions, data contracts, authentication, metadata integration and tests; not sibling libraries or account administration.

## Workflow

1. Inspect live master, issues, open PRs, active work and evidence. Use a short-lived isolated branch and specify acceptance conditions.
2. Keep changes focused, preserve existing personal data and use strict TypeScript, runtime validation, accessible React components and bounded network calls.
3. Run the commands in [README.md](README.md) and all relevant gates in [TESTING.md](docs/TESTING.md). Node 22+, npm ci; change the lockfile only for intentional reviewed dependency updates. CI includes full and production npm audits and a redacted reachable-history secret scan.
4. Update the canonical affected docs, ADRs for contract/security decisions and [CHANGELOG.md](CHANGELOG.md). Record compatibility, actual checks, risk, rollback and any operator action.
5. Open a PR using the template; review exact combined head and synthetic screenshots for UI work. Merge only with passing required checks and owner-authorised scope. Verify master CI and live smoke after merge.
6. Reconcile current state, release evidence and roadmap; synchronise material changes with the Engineering Control Centre via its separate scoped PR and validation. State what remains unverified. Actual authenticated acceptance is not implied by an anonymous check.

## Boundaries

Use fictional fixtures and disposable adapters only; no real personal records, credentials, backups, owner account identifiers or paid provider requests in CI. No destructive migration, unrelated cross-repo edits, force-push, external settings changes or authentication weakening without explicit owner approval. Preserve the existing four themes, clear focus, readable contrast and truthful status. No protected-video scraping or playback. Refer to [security](docs/SECURITY.md), [data contracts](docs/DATA_CONTRACTS.md) and [design guidelines](docs/DESIGN_SYSTEM.md).
