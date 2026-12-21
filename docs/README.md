# Documentation index

Baseline reviewed 20 December 2026 IST at master `2cb3c7fd59f95fb25614d5ffbf43e8e6443e1162`. Current source, tests, workflow configuration and fresh deployment evidence take precedence over this dated checkpoint.

| Area | Canonical document |
| --- | --- |
| Product, routes, tags, collections, detail UI and limitations | [Private catalogue / user guide](PRIVATE_CATALOGUE.md) |
| Architecture and source boundaries | [Architecture](ARCHITECTURE.md), [Integration](INTEGRATION.md) |
| Persistent record, identity, API and import/export contracts | [Data contracts](DATA_CONTRACTS.md) |
| Access, threat model and incident response | [Security](SECURITY.md) |
| Deployment, configuration, recovery and acceptance | [Operations](OPERATIONS.md) |
| Vision, evolution and feature maturity | [Current state](CURRENT_STATE.md) |
| Current evidence and open work | [Release candidate](RELEASE_CANDIDATE.md), [Roadmap](ROADMAP.md), [Changelog](../CHANGELOG.md) |
| Testing and visual conventions | [Testing](TESTING.md), [Design system](DESIGN_SYSTEM.md), [Branding](BRANDING.md) |
| AI agent onboarding and PR practice | [Agent agreement](../AGENTS.md), [Contributing](../CONTRIBUTING.md), [Handover](SESSION_HANDOVER_PROMPT.md), [PR template](../.github/pull_request_template.md) |
| Actions storage, retention and cleanup | [Actions housekeeping](ACTIONS_HOUSEKEEPING.md) |
| Decisions and owner settings | [Decisions](DECISIONS.md), [Repository settings](REPOSITORY_SETTINGS.md) |
| Legacy vault recovery only | [Private offline](PRIVATE_OFFLINE.md) |

## Historical and planning references

[Initial implementation](IMPLEMENTATION_STATUS_2026-11-18.md), [initial validation](VALIDATION_STATUS_2026-11-18.md), [original demo](DEMO_PREVIEW.md), [initial staging](PRIVATE_STAGING.md), [shared-core proposal](SHARED_CORE_INTERFACE_PROPOSAL.md), [ADR-006](adr/006-private-media-data-provider-and-sync.md) and [ADR-008](adr/008-personal-tracker-foundation.md) are historical or proposed. [ADR-009](adr/009-cloud-only-library.md), [ADR-010](adr/010-transient-provider-metadata.md) and [ADR-011](adr/011-session-and-auth-hardening.md) record current approved constraints. Never rerun initial setup or migrations against live records based on an old snapshot.

[Bulk metadata research and import](BULK_IMPORT.md): public workflow, local preparation, review and authenticated import.

[ADR-012](adr/012-expiring-provider-summary-cache.md) records the owner-approved design for a separate, optional expiring provider cache and bounded larger record pages. Activation requires provider retention clearance and the additive migration; ADR-010 remains in force otherwise.
