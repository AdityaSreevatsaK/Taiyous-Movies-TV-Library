# Private catalogue user guide

The library is private after Hugging Face owner sign-in. It tracks personal viewing, not video files or playback.

## Navigation and discovery

| Page | Path |
| --- | --- |
| Library (also / and /private) | /library |
| Overview, Movies, TV series | /overview, /movies, /tv-series |
| Watchlist, history, statistics | /watchlist, /viewing-history, /statistics |
| Collections, Settings, Add titles | /collections, /settings, /add |
| Movie / series detail | /movies/{local-id}, /tv-series/{local-id} |
| Tag / collection shelf | /tags/{encoded-label}, /collections/{encoded-label} |

The top-right theme button displays the current palette. Open it, then explicitly select one of the four themes; Escape or an outside click dismisses it without changing the preference. The footer offers **Back to Taiyou Hub** on catalogue and detail pages, settings and signed-out states. The fixed public URL carries no private record or authentication information.

Native links support open in new tab, bookmark, Back/Forward and refresh. Title IDs survive renaming. Overview metric tiles use validated filter presets (completed, watching, episodes, rated, favourites). Returning to the originating shelf restores its in-memory filters. Same-tab login resumes a validated route for ten minutes. Unknown titles show a generic unavailable page after authentication. Tag and collection names are visible in URLs/history; avoid sensitive labels.

Search by title or alias, filter by kind, saved genre, viewing status, collection, rating and favourites, sort and scroll all matching titles. Overview links to completed/rated/favourite shelves and continue watching. Add titles searches TMDB (movie, TV or both) with optional year; manually enter missing titles if needed. Choose Add selected title to open the personal details dialog: viewing status, 1–10 rating, favourite, optional notes. Skip & add uses Planned, unrated, not favourite and empty notes. Cancel/Escape writes nothing. Existing-title matches prevent duplicate additions; Settings offers guided explicit matching for unlinked titles.

The theme-aware glowing scroll spine follows the four appearance palettes across pages and internal panels. Scrolling remains native; Firefox uses its standard theme-coloured fallback, and touch devices keep OS-controlled scrollbar behaviour.

## Title details

Full-width stable scenic landscape/celestial banner from the approved Novel-inspired selection, actual movie/TV poster (or CSS placeholder), compact contrast panels, upper-right favourite and collection membership. View synopsis, release year, runtime, cast and read-only season/episode counts. Cast links open external TMDB person filmographies in new tabs; no internal actor catalogue. First eight cast credits, up to 24 when expanded. Existing personal override fields, viewing history and notes remain separate from transient metadata. Status and rating controls save explicitly chosen values; film viewing events can be logged with optional date, and no date or episode history is fabricated by setting status. Production TV pages show seasons/counts only, not track-season buttons or episode checklists. Legacy episode progress/ratings/history remain in storage and backups.

## Tags and collections

Both banner and Tags & genres card show one natural alphabetical list of valid live TMDB genres, saved genres and personal labels, identical presentation and hyperlinks; case-equivalent source labels take precedence. Add personal tags via the input, with existing-tag suggestions. Remove personal tags using the adjacent × button (also available in Metadata and notes); live provider genres are not removable from the display via personal controls. Saved metadata remains editable in the dedicated editor. Tag shelves include both media types and reuse the transient catalogue summary index, requesting missing linked identities in bounded batches of 24; partial failures are shown and retry is available. Unlinked/offline records use saved labels. No provider metadata persisted.

Create a collection with its first title from Collections or use Add to collection on a title. Search existing collections, add or remove membership, navigate via collection links in banner/card/directory. A title can belong to multiple collections. Empty standalone and nested collections are not supported. Removing membership does not delete a title.

## Cloud, themes and recovery

Four themes only: Charcoal (default), Plum, Sage, Sepia; local theme preference only. Icon-only cloud disclosure shows real connection, pending/conflict status and refresh. Translucent top-right action confirmations appear only after matching clean cloud acknowledgement, expire after 4.5 seconds, never shift layout. Warnings stay until dismissed/resolved. Private edits require connectivity and valid owner session. An already-open tab can show loaded records offline until known expiry; no new durable offline access. On expiry or rejected session the library locks and hides titles; pending drafts remain in the tab. Sign in again in another tab and Unlock library, do not close the original tab with pending edits.

Settings includes export backup, import preview (JSON/CSV/XLSX), guided matching, sign out, sign out all devices, optional legacy vault export and About & credits. Backups are plaintext; keep private. See [operations](OPERATIONS.md) and [data contracts](DATA_CONTRACTS.md).

## Metadata limitations

TMDB is the only provider. Regional coverage can be incomplete; use manual entries and explicit matching. Alternate providers were discussed but deferred. The unlocked library scans all linked identities once in successive batches of at most 24; original languages, genres and poster references are reused on route/filter changes. Poster images load lazily; the shelf is one continuous scrollable grid. Full metadata/credits load only on opening a title. Server isolate summary reuse lasts up to 15 minutes; cold starts may fetch provider summaries again. No durable provider data is stored; source identifiers and chosen title/year are retained. Required TMDB attribution is in Settings About & credits, accessible via the footer. Scenic image provenance is in [scenic-backdrop.ts](../src/private/scenic-backdrop.ts) and [branding](BRANDING.md). No title or local ID is sent to the scenery CDN. Actual provider availability and authenticated acceptance depend on owner configuration.

## Bulk research and startup

Use the [bulk-import guide](BULK_IMPORT.md) to prepare researched title batches, then review and apply via the authenticated import preview. Public workflow inputs are not private; use local preparation for personal lists. On startup a full-screen palette-aware symbol/title screen covers session discovery and initial catalogue loading. If the session is absent, one automatic top-level HF OAuth navigation is attempted per tab; existing provider login may make it seamless, but HF may require sign-in or consent. Explicit sign-out opts out until manual sign-in. A failed attempt shows the manual fallback. No authentication checks or session expiry were relaxed.

### Guided spreadsheet import

Add titles → Import from Excel (also available in Settings → Import catalogue) accepts legacy Movies and Drama workbooks with title banners, Name headers and multiple visible worksheets. Choose a worksheet or all, review the inferred movie/TV type, year and viewing status, with blank statuses automatically assigned Planned. Explicit recognised statuses are preserved; unknown values need review. Explicit Movie episode markers identify films. Blank years and explicit missing markers (such as -, N/A and Unknown) are treated as unspecified; genuinely invalid years and unknown statuses require review. Review cards explain whether the problem is an invalid field, conflicting year/language, no exact match or multiple possible matches; source opinions, language, episode labels and external rating values are preserved as notes, not inferred personal ratings. Select Check with TMDB to search titles with up to four concurrent requests, staggered by 100 ms (only title and kind sent; identical queries share one request; stop/retry available). A unique exact title (including original title) with a known provider year is selected automatically when supplied year/language agree; ambiguous identities or conflicting information require selection. Review only exceptions by default; compact poster cards show title, year, original language and status. Ready, skipped and all-title galleries are optional, with editing collapsed. Exclude duplicate rows or explicitly import without a match. Import ready titles then Confirm import. Existing titles are never overwritten; the existing cloud refresh and revision-safe import path still applies. No spreadsheet contents go to GitHub.

The Add titles button toggles the add view. Closing returns to the previous shelf and its filters, or My Library for a direct /add visit. Closing an unconfirmed import asks before discarding it; no records are written by opening or closing the view.

After confirming an import, the persistent Import progress panel shows preparation, acknowledged saves, verification, completion or interruption. Up to four distinct records save concurrently using existing revision checks; skipped titles are counted separately. Keep the tab open until verified; retry incomplete saves or resolve conflicts. Rating labels match the Novel Library ten-point scale. Detail browser tabs display the authenticated title; browsers may retain the name in history. Worth a rewatch is a separate boolean for both media types, defaults to false, appears on marked tiles, can be toggled in details or set during addition, and has a catalogue filter.

Drama follows My Library in top navigation. Only aggregate shelves have Drama, TV Series and Movies controls; dedicated shelves use the main navigation instead. Search, Language and Watch status (except the fixed Planned watchlist) remain visible in a compact primary row. More filters opens a separate responsive panel for collection, genre, rating, sorting and boolean filters. Overview and Statistics separate completed dramas and TV series using the same classification as their linked shelves. Drama means East/Southeast Asian series, not the provider genre. Old imports use source-language notes; other linked titles use transient original language, with unclassified series defaulting to TV Series. Use Library category in Details or Add Title to override. Original language appears in Details and the catalogue Language filter; Unknown covers missing metadata. The once-per-unlocked-session scan requires no record writes; a reload/new login may fetch again because provider metadata cannot be stored durably. All matching catalogue titles are shown without pagination; import review pagination and viewing journal pages are unchanged.

Drama detail pages collapse the Cast section by default. Show cast expands it; Hide cast collapses it again. Movies and other TV series retain the expanded default. The preference is local to the open detail view.

Delete collection is available on each named collection card. Confirm the member count before removal. The operation refreshes and checks the reviewed records, removes only the named membership, and uses existing revision-checked cloud writes. Titles, viewing progress, ratings, tags and other collections remain intact. Export a backup first if desired. If a concurrent change or partial save prevents confirmation, review the current records/conflicts and synchronise again; collection deletion is not an atomic multi-record transaction.

Personal ratings, favourites, rewatch, status and notes on existing clean records save directly with revision checks, without refreshing the entire catalogue. Routine clean refreshes do not disable editing. Bulk import completes on exact confirmed acknowledgements; incomplete writes still require reconciliation. Keep the tab open for pending edits; successful notifications are based on validated cloud acknowledgements, not optimistic UI changes.

Details release year and recognised original language codes link to validated, bookmarkable library filters. Release year uses the owner value first, then the transient catalogue summary. Specials appear after regular seasons; cast toggle shares the heading row. Collection management and membership links sit together in the hero, replacing the sidebar card. Tag suggestions appear only while typing; comments precede collapsed metadata editing.

Optional cloud metadata cache: when activated under ADR-012, existing linked titles are backfilled on the first authenticated visit, with loaded/total progress. Subsequent visits read unexpired summaries from D1 and fetch only missing/expired entries; new links use the same path. Settings > Catalogue metadata shows the activation state and provides an explicit refresh. If not activated, metadata remains transient as before. Full cast/details still load only when opening a title, images remain lazy, and personal data is unchanged.
