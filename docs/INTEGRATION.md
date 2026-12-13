# Integration with Taiyou's Shared Core and Other Libraries

## Contract: independence first
Every app must start independently and display a meaningful empty/error state without Shared Core online. Normal Movies & TV browsing requires its own authenticated cloud service. A parent hub navigation link is not an internal service dependency. The parent hub initially lives in `Taiyous-Shared-Core/apps/hub`. Taiyous-Movies-TV-Library remains a distinct deployment with its own permissions and data model.

## Current (implemented) integration
The production tracker imports no packages from Shared Core, contacts no Novel Library endpoints and assumes no shared auth. The Hub links to the verified production URL; the application footer links back to https://taiyous-shared-core.pages.dev/ using a fixed HTTPS anchor and no-referrer policy. It is not a runtime service; no credentials, query data or shared authentication are sent. Visual reference and approved copied branding/scenery are not shared storage or authentication. Do not introduce a fake link or dependency.

## Planned integration points
1. `@taiyou/contracts`: experimental namespaced media identity and personal rating semantics. Requires version stability, compile-time type checks AND runtime schema validation before use.
2. `@taiyou/ui`: stateless presentation primitives, explicit accessibility and theming contracts. Avoid importing shared business actions or storage code.
3. Hub navigation: implemented as reciprocal public HTTPS links; never embed private information in URL query parameters.
4. Optional opt-in cross-media search: future server-side aggregator designed for authorisation, not browser reads against the other private datasets.
5. Optional cross-media collections: separate opt-in feature requiring `{kind, namespace, localId}` references and conflict migration. Existing novel collections must not be rewritten.

## Versioning strategy
Keep package exports small. A shared contract change must be backwards-compatible, unit-tested and reviewed by each consuming app. Start with private npm workspace packages in Shared Core; do not publish a registry package or copy dist artifacts into other repos without owner's approval. When adoption is real, choose a pinned semver release and automated change propagation with rollback. Avoid Git submodules, floating Git URLs, runtime CDN imports and import cycles.

## Authentication and URLs
Cloudflare Pages apps on different origins cannot share same-origin HttpOnly cookies by magic. There is currently **no shared account/identity service**. Design explicit per-app login or deliberate future central identity via an ADR with OAuth redirect origins, scopes, CSRF, logout and session revocation. No prototype that writes auth tokens to localStorage.

## Metadata and file ownership
Keep private viewing history distinct from public metadata; record source and attribution for imported metadata/artwork.
A shared hub must never proxy protected media without appropriate server-side permission controls. Films and TV must not share an ambiguous progress format. No scraping protected video services or claiming licensed playback before integrating authorised sources.

## Compatibility checklist
Before adopting a Shared Core version: run app tests offline and online, verify exports and CSS isolation, confirm keyboard/mobile accessibility, inspect transitive dependencies and bundle size, verify the hub can be offline, and stage a rollback. Update this file with exact versions and links.
