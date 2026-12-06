# Private catalogue experience

Collections are named per-title memberships, not independent empty lists. An optional annotations.collections field extends v2 records without forcing older backups to change. Names are case-insensitively unique per title, limited to 30 per record. Collection membership is synchronised with the cloud record revision; the browser does not persist it. Removing a membership does not delete the title. Filters combine kind, status, collection, genre, rating, favourites and search; sort and page at 24 records. Statistics distinguish known checked episodes from unknown IDs, explicit completion from watch progress and dated events from unknown dates. Runtime counts only current watched titles/episodes with known duration, not rewatch time. Manual TV episode logs preserve history independently of checkboxes. Artwork placeholders are CSS, not licensed posters. No live data used in testing.


## Cinematic catalogue redesign (feature branch)

The default signed-in view is the poster-first library, with compact responsive tiles, dedicated title editing, separate add/search and settings/import pages, overview, movie and TV filters, watchlist, collections, viewing history and statistics. Linked titles load artwork when near the viewport with a maximum of four concurrent metadata requests; navigation cancels queued/in-flight work. Search shows transient posters, and manual entries can be explicitly linked without changing identity, progress or annotations. Provider art and descriptions are never persisted by these flows. A compact credits footer retains attribution. Official logo path corrected to the observed current TMDB asset path; authenticated production rendering remains unverified. The ZIP itself was not available in this session; the exact approved dark Sun WebP, favicon and app icons were recovered byte-for-byte from the existing Novel and Manga library branding. See the provenance document. No logo was redrawn and no sibling repo was modified. No migration. Rollback is a deployment of the preceding build, without changing D1.

Overview has a separate continue-watching shelf; collections have named selection; viewing history is paginated. Browsing remains available during synchronisation and while disconnected in an already-open tab; write controls remain disabled. No offline storage or service worker is introduced by the app manifest.

## Unified library shell

Production `/` opens the same owner-authenticated library as `/private` (legacy bookmarks and OAuth callback remain valid). The synthetic catalogue is development-only at `/__demo`; it is excluded from production JavaScript. The full-width shell uses the Novel Library navigation, Sun branding and four selected palette names as reference. Charcoal remains default with cinematic gold; other palettes use the Novel Library colour tokens. Theme changes persist only a non-sensitive device-local preference, never personal records. The cloud pill reports verified service/session/sync state, not Hugging Face dataset storage. Clicking it exposes connection details and settings. The neighbouring refresh button retains explicit synchronisation. No server contracts or migrations changed.

The owner narrowed the theme choices to Charcoal (default), Plum, Sage and Sepia. Other palette IDs fall back to Charcoal. No other sibling-library themes are shipped here.

## Guided metadata matching and TV progress

Settings includes a sequential owner-reviewed queue for unlinked titles, with session-only skip/revisit controls. Searches are cancellable and only the selected provider ID is saved; the existing revision-guarded link operation preserves personal fields. No automatic matching, scraping, background jobs or durable provider artwork are introduced. TV details show progress against listed episodes, the next unwatched regular episode in existing season order, and an explicit mark-remaining action per season. These actions retain unknown watched IDs and history and never infer completion. Catalogue selection/statistics are memoised, unchanged cloud rows retain references and recent sorting calculates each latest date once.

## Refined title detail page

The owner requested Novel Library-style detail presentation. The detail page uses a dedicated breadcrumb/back control, larger theme-aware cover hero, status and rating facts, and responsive information/management cards. Manual season editors are collapsed until requested. Unlinked titles show a direct Match on TMDB action; no automatic links or personal record changes. Routine successful synchronisation is represented by the existing cloud pill rather than a full-width banner. Required TMDB logo and notice are retained in the explicitly labelled Settings About & credits section, accessible from the compact footer link, rather than repeated on every page. No schema change.

## Story-first refinement

The detail page now uses a transient TMDB backdrop and poster, explicit status and rating controls, automatic live synopsis/runtime/TV totals, and season tracking actions beside available provider seasons. Personal overrides win, provider totals are distinct from tracked counts, and no title is automatically linked. The top navigation replaces redundant breadcrumbs. Overview metrics navigate to matching filtered shelves. Discovery supports both media types, keyboard submission, poster cards, existing-link detection and explicit selected-title confirmation. The cloud pill integrates refresh without changing authentication or sync semantics.

## Editorial cast and season summary

The owner requested season names and episode counts only. Detail pages no longer expose season imports, episode checkboxes, per-episode logging or season editing. Previously saved season slots, ratings, watched IDs and viewing events remain intact in the cloud and exports; legacy aggregate statistics remain available. Linked titles show read-only cast (up to 24 credits, first eight shown by default), using bounded optional TMDB credits and authenticated lazy profile images. Personal notes have an independent save action. The shelf uses the Novel Library's responsive six/five/four/three/two-column rhythm and a 42px icon-only cloud disclosure with centred connection dot and refresh inside. No schema migration or deletion.

### Hero polish

The title-level favourite toggle is a single heart with a pressed state. Linked titles have no metadata shortcut in the hero; the existing metadata editor and unlinked matching flow remain. Genres are noninteractive labels: all transient provider genres plus distinct personal genres, deduplicated case-insensitively. This changes display precedence only; it does not persist provider genres or alter saved records or catalogue filter semantics. Provider classifications may legitimately contain one genre.

### Photographic backdrop visibility

Match the Novel Library's photographic treatment: full-opacity, unfiltered backdrop with a faint 25% left-edge tint tapering to transparent at 65% width. Compact dark title, metadata and genre panels and individual controls protect readability without a full-banner dark overlay. Existing artwork and theme selection are unchanged.

### Add selected title

Selecting a TMDB result opens a compact theme-aware native modal with optional initial viewing status, 1–10 rating, favourite and notes. Add to library saves the selected values together with the new record, without inferring any viewing dates or episodes. Skip & add ignores all draft details and uses Planned, unrated, not favourite and empty notes. Cancel/Escape makes no writes. Manual entry remains unchanged. A fresh local duplicate check and the existing revision-safe save path remain in place; no schema migration or provider metadata persistence.

### Full-width scenic banners and filmographies

The title hero now fills the viewport with narrow gutters, using the Novel Library's five vetted landscape/celestial Unsplash photographs instead of actor backdrops. The poster remains specific to the title. The stable selection uses the local ID only locally; fixed photo URLs have no referrer, credentials or title/query data, and failure falls back to the existing gradient. CSP allows only images.unsplash.com in addition to existing image sources. Credits and source URLs are recorded in scenic-backdrop.ts (Unsplash licence: https://unsplash.com/license). Cast cards link directly to the validated TMDB person ID in a new tab with noopener noreferrer. This is an external filmography, not a locally stored actor catalogue. The favourite control sits at the top right. Zero sync counts are omitted; nonzero warnings remain. The cloud SVG uses the exact Lucide Cloud path and Novel Library geometry, retaining additional pending/error states.

### Floating action notifications

Novel Library-inspired top-right translucent confirmations replace global in-flow notices. Favourite, rating, status, collection, comments, viewing history, metadata and title additions are acknowledged only when the saved record is confirmed clean in cloud state; no idle-sync success banners. Warnings remain dismissible and do not time out. Successes expire after 4.5 seconds, respect reduced motion, and do not move the page or take focus. Pending/conflict counts remain in the cloud disclosure rather than inserting a temporary detail-page row. Search and form-specific feedback remain contextual.

### Addressable library navigation

Section paths: /library, /overview, /movies, /tv-series, /watchlist, /viewing-history, /collections, /statistics, /settings and /add. Title URLs use the stable local record ID, not a title or TMDB ID: /movies/<id> or /tv-series/<id>. This avoids ambiguous links and keeps renames from breaking bookmarks. The root and /private remain supported. Overview metric links support validated non-sensitive filter presets; arbitrary search text and collection names are not put in URLs. Native anchors support copy-link/new-tab behaviour; same-tab navigation and Back/Forward use browser history. Unknown or unavailable titles show a generic not-found state after authentication. Same-tab OAuth sign-in restores a validated route stored temporarily in sessionStorage (ten-minute expiry), never a token or private record. All APIs still require owner authentication. No storage or schema migration.

### Personal organisation and Novel-style details

Optional personalTags (up to 50 validated labels) are separate from saved genres and transient TMDB data. Title hero and dedicated tag card link to /tags/<name>; matching saved genres/personal tags are exact case-insensitive across films and TV. Existing-tag suggestions reduce duplicates; removals affect personal tags only. Tag labels and collection names appear in explicitly requested route paths and browser history, not provider requests (Referrer-Policy no-referrer). Collections use existing name membership records: create with first title from Collections or use the searchable title picker; memberships link to /collections/<name>. Empty standalone and nested collections are not supported in this storage model. No SQL migration or bulk rewrite; optional record field accepted by shared server/client validator, backups retain it. Older clients without the optional field parser must refresh after release. No provider data persistence. Existing collection memberships are preserved.

### Live genre navigation and detail parity

All valid live TMDB genres, saved genres and personal tags appear once in the hero and tag card, with links to the same shelf. Opening a tag shelf checks linked provider identities using four cancellable workers sharing the artwork limiter; results are transient in memory, progress and partial failures are explicit, and unlinked records continue to match saved labels. No provider metadata is persisted. Collection membership is positioned upper right, and information, tags and comments cards use outline icons. Existing saved tags are suggested even before typing.

### Uniform tag presentation

Following Novel Library alphabeticalBookTags and details-tag styling, saved genres, transient provider genres and personal tags share identical hash-icon anchor chips in natural alphabetical order. Source labels win case-equivalent duplicates; only display order changes, not stored annotations or imported metadata. Personal-tag removal is available in the existing Metadata and notes disclosure (the local equivalent of Novel Library Master Controls), not on browse chips. Add tag retains immediate revision-safe cloud saving and existing suggestions rather than introducing a draft workflow. No schema or API changes.
