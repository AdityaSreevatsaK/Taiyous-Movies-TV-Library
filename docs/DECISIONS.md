# Decision register

| ADR | Status / current effect |
| --- | --- |
| 001 | Accepted: independent repositories, hub navigation only |
| 002 | Accepted: independent storage and OAuth; no copied Novel backend |
| 003 | Implemented: distinct movie/TV progress, explicit completion |
| 004 | Accepted: Shared Core opt-in/versioned, no runtime dependency |
| 005 | Accepted: no fake functionality or private records in public bundles |
| [006](adr/006-private-media-data-provider-and-sync.md) | Historical proposal, superseded by approved direction below |
| 007 | Historical: fictional public demo, superseded by authenticated production shell and dev-only fixture |
| [008](adr/008-personal-tracker-foundation.md) | Historical accepted tracker direction; offline and provider retention superseded |
| [009](adr/009-cloud-only-library.md) | Accepted: D1 sole durable personal store, legacy vault export only |
| [010](adr/010-transient-provider-metadata.md) | Accepted: transient TMDB, durable owner fields and references |
| [011](adr/011-session-and-auth-hardening.md) | Implemented: signed OAuth/session, revocation, bounded abuse defence and release gates |
| [012](adr/012-expiring-provider-summary-cache.md) | Implemented and synthetic-verified; activation gated by retention clearance, backup, migration and purge procedure |

Product decisions through PRs #19–43: four themes, scenic hero, read-only TV season counts, linked external cast, native routes, transient live genre navigation, unified personal tags, per-title collections, fixed toasts, continuous shelves, scoped filters, no duplicate category buttons, bounded metadata, responsive cover priority, Master Controls and day-based watch-time display. See [catalogue guide](PRIVATE_CATALOGUE.md) and [changelog](../CHANGELOG.md). Optional personalTags extends v2 without SQL migration; older clients must refresh. Regional provider expansion deferred.

Open: real owner acceptance, edge abuse protection, preview inventory, backup/restore verification, repository settings and future cross-media adoption. No automatic migrations or central SSO. New decisions should include status/date, problem, decision/rationale, privacy/compatibility, migration/rollback, tests and owner approval.
