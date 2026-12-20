# Bulk title import

The public repository's **Prepare bulk library import** manual GitHub Actions workflow produces a schema-v2 import file and a separate research review report. It never accesses D1, deploys code, creates an app session or writes personal records. The owner uploads the file via Master Controls > Library management > Import and reviews the preview before applying. The existing app rechecks duplicates against current cloud state, preserves existing entries and uses revision-guarded writes. A partially interrupted upload retains pending edits in the tab.

## Input

Supply a JSON array of 1–500 public metadata candidates (1 MB maximum; split large lists to suit GitHub dispatch limits). Each row requires title, kind (movie or tv), and release/first-air year. Optional tmdbId is a string of digits. Optional sourceUrl is an HTTPS research citation without queries, fragments or credentials.

```json
[
  {"title":"Fictional screening","kind":"movie","year":2025,"tmdbId":"12345","sourceUrl":"https://www.themoviedb.org/movie/12345"},
  {"title":"Fictional series","kind":"tv","year":2024,"sourceUrl":"https://example.org/series"}
]
```

The above examples are synthetic, not researched titles. ChatGPT or the owner should research actual titles, resolve remakes/alternate names and supply source links. Do not copy copyrighted descriptions/artwork. TMDB remains the app's only live metadata provider.

If a GitHub Actions secret named TMDB_READ_TOKEN is configured, the runner verifies explicit IDs or searches for a unique exact title/original-title and year match, using fixed TMDB endpoints and bounded requests. Never paste the token into the manifest. Ambiguous, invalid or unavailable results are marked needs-review, not guessed. Without a token, a manually researched matching TMDB URL can supply an ID; the report explicitly labels it not API-verified. Other research links support manual unlinked entries, and are not fetched by the runner. Source links are review evidence, not arbitrary fetch targets. App metadata remains transient. Generated records default to Planned/unrated/not favourite/no notes or history.

## Privacy and execution

This repository is public: dispatch inputs, logs and artefacts may be visible to others. Use Actions only for intentionally public metadata lists. The explicit public_metadata_only confirmation is mandatory, not a privacy guarantee. Artefacts expire after one day. Never send actual private viewing lists, ratings, notes, owner IDs or credentials through Actions. For a private list, prepare the same manifest locally:

```bash
node scripts/prepare-bulk-import.mjs manifest.json output
```

Optionally supply TMDB_READ_TOKEN through the local environment, without persisting it in Git or shell history. ChatGPT can also prepare the validated JSON backup directly from a researched list without GitHub. The script writes library-import.json and review-report.json. Inspect both, correct unresolved candidates and rerun if needed. Download the import JSON and use the authenticated application's existing import preview and confirm. No direct GitHub-to-D1 write credential or new server endpoint.

The workflow prepares identifying facts (title, kind, year and verified/reviewed TMDB reference), not a durable copy of provider synopsis, cast, images or episode descriptions. Linked titles enrich live in the app; unlinked regional titles may need owner-entered metadata. No actual title batch has been imported by creating the workflow.

## Owner spreadsheet uploads

For legacy XLSX lists use the authenticated Add titles → Import from Excel (or Master Controls → Library management → Import catalogue) guided review. Visible sheets with title/name headers are extracted locally. Review movie/TV type, ambiguous years/statuses, duplicates, source notes and TMDB suggestions; only the title and media kind are sent to the existing authenticated search endpoint. Checks use up to four concurrent searches with starts spaced by 100 ms. Identical title/kind queries within a run share a request. A provider failure, including a rate limit, stops new work without discarding successful matches; retry remaining titles manually. Unique exact matches without contradictory year/language are auto-selected; ambiguous candidates appear with cover, title, year and original language. Review only exceptions, optionally view the ready gallery, then select Import ready titles and confirm. No workbook or viewing history goes into Actions. Standard CSV/XLSX and JSON backups retain their existing validated flow.

Blank spreadsheet viewing statuses (including a missing status column) default to Planned for movies and series. Unknown non-blank statuses require review; existing records and JSON backup contracts remain unchanged.

After Confirm import, the Import progress panel shows confirmed saves, skips, verification and explicit persistent completion/incomplete state. Keep the tab open until verification completes. Four concurrent CAS writes retain safe retries.

Missing release year markers (including dashes, N/A and Unknown) are interpreted as no year, in legacy and standard spreadsheets/CSV. Genuine invalid years, conflicting metadata and ambiguous provider identities still require attention; visual review cards explain the reason.
