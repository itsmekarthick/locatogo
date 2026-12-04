# Testing

## Test layers

- Unit: validation, permission decisions, slug rules, status transitions, duplicate signals, and commission calculations.
- Integration: repositories and server workflows against Supabase test data.
- RLS: cross-tenant read/write/delete isolation, including payments and audit logs.
- E2E: signup, domain/category/listing creation, publication, public discovery, submission, moderation, claim, import, and featured purchase.

Each phase adds focused tests for the code it introduces. A phase is not complete until type checking, linting, and its relevant tests pass.

The Phase 1/2 pgTAP suite is at `supabase/tests/rls_phase1_phase2.sql`. It exercises table presence plus tenant A read/update/delete isolation. Run it with `supabase test db` after starting the local Supabase stack. In this environment the command is currently blocked because the local Postgres service is not running.

Phase 3 verification should additionally cover child-record isolation, private storage paths, audit insert behavior, upload rejection for unsupported MIME/size, duplicate candidates, and CSV escaping.

## Tech Atlas

With a Node.js release that supports running TypeScript through Node's type stripping, run the focused unit tests:

```powershell
node --test src\lib\utils\virtual-window.test.mjs src\lib\map\clustering.test.mjs src\lib\map\provider.test.mjs src\lib\utils\company-brand.test.mjs src\lib\services\company-logo.test.mjs src\lib\jobs\preloaded.test.mjs src\lib\supabase\postgrest-filter.test.mjs src\lib\atlas\hub-model.test.mjs src\lib\jobs\boards.test.mjs src\lib\jobs\refresh-gate.test.mjs
```

The read-only API integration and browser tests need a running test instance backed by a Supabase dataset with Bengaluru companies. The browser test blocks external tiles and logos; the application server still reads its configured Supabase project. Use a disposable or local test project rather than changing live data.

```powershell
$env:ATLAS_TEST_BASE_URL = "http://localhost:3000"
# Optional when Playwright's bundled Chromium is not installed:
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
node --test --test-concurrency=1 src\app\api\tech-atlas\companies.integration.test.mjs src\app\api\tech-atlas\facets.integration.test.mjs src\app\api\tech-atlas\hub.integration.test.mjs src\components\explorer\atlas.e2e.test.mjs src\components\explorer\filters.e2e.test.mjs
```

The integration checks cover public pagination, literal search escaping, invalid input, caller-token independence, facet totals/filtering, genuine empty facet scopes, and logo response headers. The browser checks cover bounded rows, scrolling page by page to the last company of the hub total, list/pin interaction, keyboard selection, a single search request, responsive overflow, failed filter requests with retry versus genuine zero counts, and a filtered list whose total equals the count the filter sheet shows. Selected role filters must not be silently ignored after a failure. `hub-model.test.mjs` checks that clusters at every zoom add up to the hub total, sector counts stay faceted, pages tile the sorted list, cluster leaves page through the cluster and the dataset version tracks changes; the pgTAP suite `supabase/tests/tech_atlas_hub_engine.sql` covers the hub SQL functions and `sync_listing_jobs`. They do not establish complete database coverage, production performance, or replace the RLS suite.

## Dummy
