# AI Agent Working Agreement: Taiyou's Movies & TV Library

Applies throughout this repository. Own only `AdityaSreevatsaK/Taiyous-Movies-TV-Library`, default branch `master`. Other Taiyou repositories are independent; read them only as needed for coordination or design reference. The production site is https://taiyous-movies-tv-library.pages.dev/.

## Start every task

1. Check current master SHA, open PRs, relevant issues, overlapping branches and exact CI/deployment evidence. Do not rely on dated handovers.
2. Read [README.md](README.md), [documentation index](docs/README.md), [architecture](docs/ARCHITECTURE.md), [data contracts](docs/DATA_CONTRACTS.md), [security](docs/SECURITY.md), [operations](docs/OPERATIONS.md), [testing](docs/TESTING.md) and the task-specific source/tests/ADRs. Consult the Engineering Control Centre for routing and coordination, not permission to modify siblings.
3. Define acceptance criteria, privacy/data compatibility and rollback. Use an isolated short-lived branch and focused meaningful commits.
4. Implement and test the agreed scope, update affected documentation and changelog, review the PR diff and synthetic evidence. Owner-authorised routine changes can be merged without another routine approval when the exact combined head passes required checks. Do not infer authority for unrelated or destructive changes.
5. Verify the merged SHA, master CI and live smoke separately. Report failures and operator-only requirements; never claim unexecuted checks passed.

## Current product and invariants

- Owner-authenticated cloud-only tracker at / and /private; /__demo is development-only, excluded from production. No video storage, streaming or public catalogue.
- Independent Hugging Face OAuth, D1 TV_DB, signed expiring and revocable sessions. Never weaken owner checks, CSRF, origin restrictions, request bounds, secret scanning or CSP.
- D1 v2 records with v1 nested entry/progress validators. Stable kind:id identity, separate movie/TV progress, revision CAS, tombstones and explicit conflict resolution. Preserve existing annotations, history, unknown watched IDs and legacy fields; never infer completion, viewing dates or episode history.
- TMDB only. Full descriptions, artwork bytes and cast stay transient; the optional bounded D1 summary cache is governed by ADR-012 and disabled until its activation requirements are met. Preserve manual overrides and provider references. Do not scrape or introduce other providers without approval. Respect terms and required About & credits attribution.
- Four themes only: Charcoal, Plum, Sage, Sepia. Use Novel Library-style editorial presentation, narrow hero margins, scenic backgrounds, icon-only cloud disclosure, fixed top-right toasts, accessible native links and dialogs. Read [design system](docs/DESIGN_SYSTEM.md) and [user guide](docs/PRIVATE_CATALOGUE.md).
- Personal tags separate from source genres, unified alphabetical links; personal removal directly in the tag card or Metadata and notes. Collection membership remains per title (no empty/nested collections). Read-only season summary, no episode checklist in production UI.
- No durable client catalogue, no new offline vault or service worker. Keep pending operations only in the current tab; preserve recovery and privacy-lock semantics. Only local palette and short-lived return route are routine browser storage.

## Security and scope

Never include real personal records, credentials, cookies, provider tokens, private backups or owner identifiers in code, Git, logs, screenshots, fixtures, client variables or handovers. Treat input as untrusted. Use fixed provider destinations and bounded parsers; retain no-referrer and no-store protections. Never access real owner records for tests. Do not modify sibling repos, force-push, delete private data, reapply production migrations, change external account settings or add infrastructure/dependencies outside agreed scope. Explicit consent, verified backup and revision check are required for destructive data operations. Stop if authentication weakening, secrets, data loss or an unapproved migration is involved.

## Validation and reporting

Use Node 22+, committed lockfile, npm ci, typecheck, unit/integration tests, build, bundle and static Cloudflare checks; both Chromium suites; dependency audits and redacted history scan. Keep current JS 400000-byte and CSS 70000-byte limits unless explicitly approved. Test keyboard/focus, reduced motion and 320/375/390/768/1280px layout where relevant. Actual owner authentication, real D1 restore, TMDB and Cloudflare settings remain separate from synthetic evidence. Read [release evidence](docs/RELEASE_CANDIDATE.md) and [roadmap](docs/ROADMAP.md) for open verification. Keep historical docs clearly labelled; code and current tests prevail over outdated notes.

Bulk preparation uses [BULK_IMPORT.md](docs/BULK_IMPORT.md); public Actions never receive private viewing lists or database credentials. The startup sign-out preference and one-attempt marker are non-secret browser flags; do not weaken the existing server auth boundary.

Keep native scrollbar styling in `src/scroll-spine.css`; preserve the four theme tokens, standard and forced-colour fallbacks, native touch/keyboard behaviour and CSS-only implementation. Run the dedicated Firefox/WebKit scroll-spine regression alongside the existing Chromium suites for related changes.

Keep the shared header's compact theme disclosure and fixed public Hub footer accessible; use `tests-private/theme-control.ts` for explicit selection in tests. Do not regress viewport geometry or focus, change palette IDs/storage, or add a shared authentication/runtime dependency. Deployment remains Cloudflare Git integration; see Operations before altering build triggers.

Do not reintroduce per-tile metadata calls. Use the authenticated bounded catalogue summary index and keep full details/credits on explicit detail navigation. Provider-only summaries may be reused in bounded transient server memory; no automatic personal writes. ADR-012 permits only the separate gated, expiring D1 provider-summary cache; do not enable it without the recorded provider retention clearance and additive migration procedure.

Guided workbook imports are owner-only, client-side extraction and review. Never include uploaded workbooks or real rows in GitHub. Preserve ambiguous status/year for review, external scores as source notes, and explicit final confirmation with fresh duplicate checks. Overview Continue watching must consume the shared summary index, not per-card details.

Keep spreadsheet review exception-first and compact; exact matching must not ignore contradictory supplied years/languages or ambiguous provider IDs. Preserve explicit bulk confirmation, private source notes, and no persistent provider metadata inside personal records.

Continuous shelves and language filters hydrate the bounded optional provider cache before fetching missing summaries, with session-only reuse in the browser. Do not re-fetch on every route/filter change, write provider language to private records, infer Drama from the provider genre, or change stable movie/TV identifiers. An explicit owner series-category override is permitted.

Prioritise current shelf cover metadata between bounded batches without restarting the session index on navigation/filter changes; publish the small initial batch promptly. Keep thumbnails on the owner-authenticated fixed-size no-store proxy, with no persistent artwork bytes or per-tile metadata lookup. Cache activation still requires retention clearance including runtime/episode-count summaries.
