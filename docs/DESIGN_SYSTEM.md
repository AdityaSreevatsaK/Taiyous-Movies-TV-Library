# Visual, interaction and accessibility guidelines

## Approved direction

Novel Library-inspired cinematic, restrained editorial layout, without importing a sibling runtime or changing its code. Four production palettes only: Charcoal default, Plum, Sage, Sepia. Semantic tokens and local theme handling live in [themes.css](../src/private/themes.css) and [themes.ts](../src/private/themes.ts). Preserve exact approved Sun assets and provenance in [BRANDING.md](BRANDING.md).

- Poster-first catalogue with responsive six/five/four/three/two-column rhythm. Title pages have near-full-width scenic background (not cropped actor stills), narrow gutters, original image brightness, local translucent title/facts panels and real poster.
- Upper-right stacked heart, collection action and wrapping membership links (dedicated wide-screen column; in-flow top row on narrow screens), readable status/rating controls, one alphabetical linked tag list. Personal tags and genres share identical chips; personal tags can be removed directly with a flush, separately focusable × segment inside the same chip or in Metadata and notes.
- Below hero, left information/tags/collections/management/notes cards with outline info/tag/star icons; right synopsis, cast, season counts and history, plus film viewing log where applicable. Do not restore episode tracking UI unless explicitly requested.
- Icon-only cloud disclosure with truthful status dot and refresh inside. No redundant breadcrumbs, zero-count banner or routine saved-to-cloud banner. Fixed top-right translucent confirmations only on actual save acknowledgement; dismissible notices, no layout movement.
- Accessible compact add-title and collection native dialogs, Escape, focus restoration, no write before confirmation. Native anchors for navigation and filmography links; stable routes. TMDB notice and logo in About & credits, not repeated in footer.

## Responsive and accessible

Check 320/375/390/768/1280px, larger desktop as appropriate; no horizontal overflow, touching buttons, clipped titles or hidden controls. Maintain about 44px targets where practical, semantic landmarks, labelled inputs, aria-current, keyboard focus, readable contrast, reduced motion and clear empty/loading/offline/error states. Never depend on colour alone. Existing automated contrast tests are not WCAG certification.

## Native glowing scroll spine

Adapted from [Novel Library PR #157](https://github.com/AdityaSreevatsaK/Taiyous-Novel-Library/pull/157), using the existing root theme attribute and four palettes: Charcoal gold, Plum mauve, Sage green and Sepia muted violet. [scroll-spine.css](../src/scroll-spine.css) styles all native scroll containers globally (page, horizontal navigation, dialogs, nested lists and text areas). Fine-pointer Chromium/WebKit use an 18px page track, 10px internal track, rounded static gradient and inset glow intensified on hover/drag. Standard scrollbar colours are the fallback (Firefox); system scrollbars are retained in forced-colour mode, with no desktop geometry imposed on touch devices. OS overlay visibility and native select popups remain browser-controlled. No animation, custom scroll handlers, layout/overflow changes or new reader/player. Native input, wheel, keyboard and touch scrolling remain in control.

## Compact theme palette and Hub return

Adapted from Novel Library PRs [#159](https://github.com/AdityaSreevatsaK/Taiyous-Novel-Library/pull/159) and [#163](https://github.com/AdityaSreevatsaK/Taiyous-Novel-Library/pull/163). The shared header uses `ThemeSwitcher.tsx` with current swatch/name/chevron, a two-column disclosure, active checkmark, explicit choice, outside click, Tab/arrow navigation and Escape/focus restoration. Opening does not write preferences. The same four IDs and storage key are unchanged. Narrow screens wrap the controls into two rows; palette size is viewport-bounded. `SiteFooter.tsx` places the no-referrer public Hub link in normal flow beneath the catalogue, details and settings, with the Hub link and creator credit centred and About & credits aligned to the far right (its own row on narrow screens). This tracker has no immersive reader or player. Inline SVGs avoid introducing an icon dependency.

## Performance

Keep JS <=400000 and CSS <=70000 bytes; remove unused styles instead of raising limits by default. Responsive images and lazy loading, bounded catalogue summary requests (24 identities, four upstream workers per batch), cancellation, continuous shelves, first six pending summaries before remaining batches of at most 24, responsive authenticated thumbnails and no persistent artwork; optional summary cache only under ADR-012. See [testing](TESTING.md) and [catalogue guide](PRIVATE_CATALOGUE.md).

Browser chrome uses the transparent theme-aware SVG favicon and short `TMTVL - …` route labels. Detail titles use the authenticated record name, with generic fallbacks while locked/loading; keep the existing header and installation assets unchanged.

Use main navigation as the single Drama/Movies/TV Series selector; only scoped shelves need the optional Media type advanced filter. Master Controls is rightmost, with Analytics and Library management. Show estimated watch time in days and exact hours/minutes on hover/focus. Keep metadata/notes at the end, cast collapsed and specials last.
