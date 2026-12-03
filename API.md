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
- Public responses are cached for five minutes with stale-while-revalidate. They do not expose unpublished listings or accept a tenant ID.

`GET /api/company-logo` accepts a hostname in `domain`, an optional `title`, and optional `fallback=none`. Images are fetched only through the configured logo service, checked for size and supported raster signatures, and cached. With `fallback=none`, a missing image returns 404 and provider failure returns 503; otherwise an SVG initials fallback is returned with `X-Logo-Status`. Invalid hostnames return 400. Image responses have a restrictive content-security policy.

## Planned operations

Listings: `createListing`, `updateListing`, `deleteListing`, `publishListing`, `approveListing`, `rejectListing`, `suspendListing`, `archiveListing`, `bulkUpdateListings`, `duplicateCheck`, `getListing`, `listListings`.

Domains/categories: create, update, delete, reorder, and directory configuration workflows.

Later modules add imports, claims, media, advertising, payments, analytics, and platform administration as defined by the PRD.
