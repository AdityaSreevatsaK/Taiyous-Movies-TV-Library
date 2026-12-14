# Taiyou branding provenance

The originally referenced ZIP was not available to this session. The existing Novel and Manga repositories carry identical, owner-approved logo bytes, documented in the Novel Library's [approved Sun branding section](https://github.com/AdityaSreevatsaK/Taiyous-Personal-Library/blob/master/docs/LOCAL_USAGE_ANALYTICS_AND_BRANDING.md#approved-sun-branding-14-november-2026). The dark theme uses the existing gold Sun exactly as supplied to those applications.

| Asset copied without alteration | Git blob SHA |
| --- | --- |
| `public/branding/sun-dark.webp` | `565156eb5da784cdf1c4117a5d300b05dae71d35` |
| `public/branding/favicon-dark.png` | `14fc5a68572ae8039a5700ab2e0a791253213879` |
| `public/branding/taiyou-app-192.png` | `1f69292d4415e5f4177e3e07354deae85b0119d3` |
| `public/branding/taiyou-app-512.png` | `5bfca1636c32851e7b0728b8670c4050fbc0a98f` |

The source is the Novel Library's `public/branding/`; the Manga Library tree has the same blob IDs. No edits to either sibling repository. The favicon, header and application icons reference the exact dark variant. The manifest supplies icon metadata only, without introducing an offline service worker or local catalogue. The previous Hub-specific logo alternative is not used.

The unified shell also copies `sun-light.webp` (`d292f5b3f8306925b93f1db4b7bee77324072a01`) and `favicon-light.png` (`00d7d94e0a600fa2b000051e76a0611ba455b29a`) byte-for-byte from the Novel Library. Light themes use the Sapphire/Gold variants and dark themes the existing golden variants; install icons remain the approved golden images.

## Transparent browser favicon

The browser tab now uses the Novel Library's `favicon-transparent-dark.svg` and `favicon-transparent-light.svg`, copied byte-for-byte from commit `2568ce65d399e8cb61dc0012712421447bc56fe3`. Charcoal/Plum select the dark variant and Sage/Sepia select the light variant through the existing palette handler. No square background; header WebP artwork, PNG assets, manifest/install icons and theme preferences remain unchanged. The static shell starts with `TMTVL - Home Page`; section labels stay short. Loaded authenticated detail pages show the movie/series name, with Details fallback until loaded or when locked. Browser history may retain the name; tag and collection labels stay generic.
