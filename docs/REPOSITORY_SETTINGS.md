# Repository metadata and owner settings

Verified via GitHub API on 6 December 2026: repository public, default master, description and homepage unset, topics empty. Production shell verified; repository visibility does not grant access to private D1 records. No settings changed by this documentation work.

Suggested GitHub About values (owner can edit via repository About gear):

- Description: Private personal movie and TV library with watchlists, ratings, tags, collections and cloud synchronisation.
- Website: https://taiyous-movies-tv-library.pages.dev/
- Topics: movies, tv-series, watchlist, personal-library, react, typescript, cloudflare-pages, cloudflare-d1.

The available GitHub connector can read but does not expose an edit-repository-metadata action. Do not claim these values are applied. Public visibility remains unchanged; making a repo private does not protect already-public deployments.

Recommended: require PR and passing quality/secrets/browser gates, restrict force-push/deletion, least-privilege token, secret scanning and dependency alerts. Verify account MFA and branch protection in the dashboard. Cloudflare Access and preview inventory are separate operator settings. See [operations](OPERATIONS.md), [security](SECURITY.md) and [release evidence](RELEASE_CANDIDATE.md).
