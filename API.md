# API and Server Actions

Sensitive operations use Next.js server actions or route handlers. UI components do not contain scattered database queries.

## Conventions

- Authenticate before parsing resource input.
- Resolve tenant context from the trusted session/domain, never from an arbitrary form field.
- Validate with Zod on the server.
- Check centralized permissions before repository calls.
- Return typed success/error results without leaking database details.
- Write audit events for important mutations.

## Implemented operations

Auth: `login`, `signup`, and `logout`. Signup passes workspace metadata to the server-side Supabase auth trigger, which creates the profile, tenant, and owner membership.

Admin CRUD: `createDomain`, `createCategory`, `createListing`, and `archiveListing`. Each resolves the active tenant from the authenticated membership and validates inputs with Zod; no action accepts a tenant ID from the browser.

Phase 3: `createCustomField`, `saveSocialLink`, `saveHours`, `uploadListingMedia`, `findDuplicateListings`, and `GET /api/admin/listings/export` are tenant-scoped. Media uploads validate type/size, write to private storage, then persist metadata with cleanup if persistence fails.

### Public Tech Atlas reads

`GET /api/tech-atlas/companies` uses an anonymous Supabase client and public listing RLS, not the caller's token or a service-role key. It returns published technology listings with coordinates, sorted by active-job count and then ID.

- Parameters: zero-based `page`, `limit` (default 500; values up to 10,000 are accepted but responses are capped at 1,000), `q`, `hub`, `country`, `stage`, and `type`.
- Search is a literal, case-insensitive substring match against title, city, locality, and short description. Hub matching uses the configured city terms; it is not identical to every client-side hub match.
- Responses contain `companies`, `page`, the effective `limit`, an exact `total` for those API filters, and `hasMore`. An out-of-range page is empty but retains the total. Invalid parameters return 400; database failures return 500.
- Responses carry `s-maxage=300` with stale-while-revalidate, which only a shared cache uses; production on Cloud Run has none, so they are effectively uncached. They do not expose unpublished listings or accept a tenant ID.

`GET /api/tech-atlas/hub` answers the explorer from one dataset per hub and filter set, so its totals, pages, clusters and facets always agree (see `DEVELOPMENT.md`, Tech Atlas hub engine). It uses the anonymous public client.

- Filters (all views): `hub` (required hub id), `type`, `stage`, `stack`, `q` (ignored below 2 characters), `level`, `work`, `role` (comma-separated ids), `freshers=1`, `hiring=1`. Invalid input returns 400; database failures return an uncached 502, never empty counts.
- `v` (optional, `stats`, `list`, `clusters`, `leaves`, `ring`): the dataset version the caller's earlier answers came from. The version is a content hash of every field of every company in the filtered hub dataset, so it changes with any data that can affect an answer. If the server's dataset differs and is at least ten seconds old, it is reloaded before answering.
- `view=summary`: per-hub companies, hiring companies and roles, per-country company totals, and unique roles. Ignores filters.
- `view=stats`: `version`, `companies`, `hiring`, `roles`, `sectors` (counts per company type with every other filter applied), `bounds` `[west, south, east, north]` or null, and `corridors` (`{ companies, roles }` per hub corridor).
- `view=list`: `sort` (`jobs`, `name`, `stage`), `offset`, `limit` (up to 100). Returns `version`, the exact `total` and `items`.
- `view=clusters`: `west`, `south`, `east`, `north`, integer `zoom`. Returns `version` and `features`: clusters (`id`, position, `count`, `hiring`, `expansionZoom`) and single companies. The counts of all features of the whole map add up to `stats.companies`.
- `view=leaves`: `cluster`, `offset`, `limit` (up to 50). The companies of one cluster by name, with their `total`. Cluster ids belong to one dataset version: when `v` is given and still differs after the reload check, the response is an uncached 409 with the current `version`.
- `view=lookup`: `ids` (up to 50 UUIDs). Companies of the hub by id, ignoring the other filters.
- `view=ring`: `lat`, `lng`, `km` (up to 100). How many matching companies are within the radius.
- `view=jobs`: `location` (`hub` default — matches roles located in the selected hub, or `all` for every office location of matching companies), `workplace`, `level`, `department`, `search`, `offset`, `limit` (up to 50). The roles of the matching companies with their `total`.
- `view=facets`: role counts per level, work mode and role type, `freshers`, `roles`, and `companies` (how many companies have a matching role).

Responses are public and cached by browsers for 60 seconds (`max-age=60`; `s-maxage=300` only applies if a shared cache such as Cloud CDN is added). They expose only published listings and active roles and accept no tenant ID.

`GET /api/tech-atlas/facets` is the same as `view=facets`, with the hub defaulting to Bengaluru and the older `workplace` and `category` names accepted for `work` and `role`. The explorer distinguishes unavailable counts from genuine zeros and offers retry; selected job filters are not silently dropped when the request fails.

`GET /api/companies/{id}/jobs` returns a published listing's stored active roles (`jobs`, `allJobs`, `total`, `sharedFrom` when another listing owns the shared ATS board, and `refresh`). When the owner has no stored roles and has a supported ATS board, the board is fetched live within the request (8-second limit) and stored through `sync_listing_jobs`, the same path as the scheduled sync, so de-duplication, board ownership and `active_jobs_count` stay correct. A board that returns 404 is treated as having no open roles. Live fetches are throttled per Cloud Run instance in memory: concurrent requests share one fetch, a success is not repeated for six hours, and failures back off from one minute to six hours. When the board cannot be read right now, `refresh` is `"unavailable"` and the response is `no-store`; the drawer then says roles are being refreshed instead of showing none. Without `SUPABASE_SERVICE_ROLE_KEY` on the service, live fetching is skipped and stored roles are returned.

`GET /api/company-logo` accepts a hostname in `domain`, an optional `title`, and optional `fallback=none`. Images are fetched only through the configured logo service, checked for size and supported raster signatures, and cached. With `fallback=none`, a missing image returns 404 and provider failure returns 503; otherwise an SVG initials fallback is returned with `X-Logo-Status`. Invalid hostnames return 400. Image responses have a restrictive content-security policy.

## Planned operations

Listings: `createListing`, `updateListing`, `deleteListing`, `publishListing`, `approveListing`, `rejectListing`, `suspendListing`, `archiveListing`, `bulkUpdateListings`, `duplicateCheck`, `getListing`, `listListings`.

Domains/categories: create, update, delete, reorder, and directory configuration workflows.

Later modules add imports, claims, media, advertising, payments, analytics, and platform administration as defined by the PRD.
