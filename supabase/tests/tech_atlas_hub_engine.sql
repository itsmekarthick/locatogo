begin;

select plan(16);

insert into public.tenants (id, name, slug) values ('00000000-0000-4000-a000-000000000001', 'Atlas Test', 'atlas-test-hub-engine');
insert into public.domains (id, tenant_id, name, slug, status)
values ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000001', 'Test Hub', 'atlas-test-hub', 'published');
insert into public.categories (id, tenant_id, name, slug)
values ('00000000-0000-4000-a000-000000000003', '00000000-0000-4000-a000-000000000001', 'Tech', 'atlas-test-tech');

insert into public.listings (id, tenant_id, domain_id, category_id, title, slug, address_line_1, status, company_type, funding_stage, latitude, longitude, city, tech_stack, short_description)
values
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000003',
   'Alpha Cloud', 'alpha-cloud', '1 Main', 'published', 'product_saas', 'Series A', 10, 10, 'Elsewhere', array['React', 'Go'], 'Cloud tools'),
  ('00000000-0000-4000-b000-000000000002', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000003',
   'Beta Labs', 'beta-labs', '2 Main', 'published', 'startup', 'Seed', 10.01, 10.01, 'Elsewhere', array['Python'], 'AI research'),
  ('00000000-0000-4000-b000-000000000003', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000003',
   'Gamma Draft', 'gamma-draft', '3 Main', 'draft', 'startup', 'Seed', 10.02, 10.02, 'Elsewhere', null, null),
  ('00000000-0000-4000-b000-000000000004', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000003',
   'Delta Nowhere', 'delta-nowhere', '4 Main', 'published', 'startup', 'Seed', null, null, 'Elsewhere', null, null);

select is(
  (select jsonb_array_length(public.tech_atlas_hub_companies('atlas-test-hub'))),
  2,
  'a hub holds every published company with coordinates in its domain, whatever its city says'
);

-- Syncing writes de-duplicated roles and exact counts in one call.
select is(
  public.sync_listing_jobs('00000000-0000-4000-b000-000000000001', '[
    {"ats_job_id": "greenhouse:1", "title": "Senior Backend Engineer", "apply_url": "https://jobs.test/1", "workplace_type": "remote"},
    {"ats_job_id": "greenhouse:1", "title": "Same ATS id", "apply_url": "https://jobs.test/1b"},
    {"ats_job_id": "greenhouse:2", "title": "Same apply URL", "apply_url": "https://jobs.test/1"},
    {"ats_job_id": "greenhouse:3", "title": "Software Engineer Intern", "apply_url": "https://jobs.test/3", "workplace_type": "unknown"}
  ]'::jsonb, 420) ->> 'active',
  '2',
  'duplicate ATS ids and apply URLs are stored once'
);
select is(
  (select active_jobs_count from public.listings where id = '00000000-0000-4000-b000-000000000001'),
  2,
  'active_jobs_count is the stored active roles'
);
select is(
  (select ats_open_roles_count from public.listings where id = '00000000-0000-4000-b000-000000000001'),
  420,
  'the ATS total is kept separately'
);
select is(
  (select workplace_type from public.company_jobs where ats_job_id = 'greenhouse:3'),
  'hybrid',
  'an unknown work mode falls back to hybrid'
);

insert into public.company_jobs (tenant_id, listing_id, title, apply_url, location_name)
values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000002', 'Legacy role', 'https://jobs.test/legacy', 'Remote');
select is(
  public.sync_listing_jobs('00000000-0000-4000-b000-000000000002', '[
    {"ats_job_id": "lever:9", "title": "Data Engineer", "apply_url": "https://jobs.test/9"}
  ]'::jsonb) ->> 'closed',
  '1',
  'legacy roles without an ATS id are closed by a sync'
);

select is(
  public.sync_listing_jobs('00000000-0000-4000-b000-000000000001', '[
    {"ats_job_id": "greenhouse:1", "title": "Senior Backend Engineer", "apply_url": "https://jobs.test/3"},
    {"ats_job_id": "greenhouse:3", "title": "Software Engineer Intern", "apply_url": "https://jobs.test/1"}
  ]'::jsonb) ->> 'active',
  '2',
  'roles can swap apply URLs between syncs'
);

select throws_ok(
  $$insert into public.company_jobs (tenant_id, listing_id, title, apply_url, location_name)
    values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000001', 'Copy', 'https://jobs.test/1', 'Remote')$$,
  '23505',
  null,
  'an active role cannot be stored twice for one listing'
);

select is(
  public.tech_atlas_hub_summary() -> 'domains' -> 'atlas-test-hub',
  '{"companies": 2, "hiring": 2, "roles": 3}'::jsonb,
  'hub summary totals companies, hiring companies and roles'
);

select is(
  (select sum((row ->> 8)::int) from jsonb_array_elements(public.tech_atlas_hub_companies('atlas-test-hub')) as row),
  3::bigint,
  'company role counts add up to the hub roles'
);

select is(
  (public.tech_atlas_hub_jobs('atlas-test-hub') ->> 'total')::int,
  3,
  'the jobs list total equals the hub roles'
);

select is(
  (select jsonb_array_length(public.tech_atlas_hub_companies('atlas-test-hub', p_freshers => true))),
  1,
  'role filters keep companies with a matching role'
);
select is(
  public.tech_atlas_hub_job_facets('atlas-test-hub', p_freshers => true) ->> 'companies',
  '1',
  'facets and the company list agree'
);

select is(
  (select jsonb_array_length(public.tech_atlas_hub_companies('atlas-test-hub', p_stack => 'react'))),
  1,
  'tech stack filter matches normalized tags'
);
select is(
  (select jsonb_array_length(public.tech_atlas_hub_companies('atlas-test-hub', p_query => '100%'))),
  0,
  'search text wildcards are literal'
);

set local role anon;
select throws_ok(
  $$select public.sync_listing_jobs('00000000-0000-4000-b000-000000000001', '[]'::jsonb)$$,
  '42501',
  null,
  'anonymous visitors cannot sync jobs'
);
reset role;

select * from finish();

rollback;
