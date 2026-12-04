-- Tech Atlas hub engine: a hub is a domain, and every hub count, list, map cluster and role total is answered from the
-- same filter function so the numbers on screen always agree. Job writes go through one transactional RPC that keeps a
-- listing's roles unique and its active_jobs_count exact.

alter table public.listings
  add column if not exists ats_open_roles_count integer check (ats_open_roles_count is null or ats_open_roles_count >= 0);

comment on column public.listings.ats_open_roles_count is
  'Open roles the company ATS reported on the last sync, before the per-company storage cap. active_jobs_count is what is stored.';

-- Escapes LIKE wildcards in user text and wraps it for a contains match.
create or replace function public.tech_atlas_contains_pattern(p_text text)
returns text
language sql
immutable
as $$
  select '%' || replace(replace(replace(p_text, '\', '\\'), '%', '\%'), '_', '\_') || '%'
$$;

-- Published tech companies with coordinates in one hub, narrowed by the company filters of the explorer.
create or replace function public.tech_atlas_hub_listings(
  p_domain text,
  p_type text default null,
  p_stage text default null,
  p_stack text default null,
  p_query text default null
)
returns setof public.listings
language sql
stable
as $$
  select l.*
  from public.listings l
  join public.domains d on d.id = l.domain_id
  where d.slug = p_domain
    and l.status = 'published'
    and l.company_type is not null
    and l.latitude is not null
    and l.longitude is not null
    and (p_type is null or l.company_type = p_type)
    and (p_stage is null or l.funding_stage = p_stage)
    and (
      p_stack is null
      or exists (
        select 1 from unnest(coalesce(l.tech_stack, '{}')) as t(tag)
        where regexp_replace(lower(t.tag), '[^a-z0-9]', '', 'g')
          like public.tech_atlas_contains_pattern(regexp_replace(lower(p_stack), '[^a-z0-9]', '', 'g'))
      )
      or l.short_description ilike public.tech_atlas_contains_pattern(p_stack)
      or l.title ilike public.tech_atlas_contains_pattern(p_stack)
    )
    and (
      p_query is null
      or l.title ilike public.tech_atlas_contains_pattern(p_query)
      or l.locality ilike public.tech_atlas_contains_pattern(p_query)
      or l.short_description ilike public.tech_atlas_contains_pattern(p_query)
      or replace(l.company_type, '_', ' ') ilike public.tech_atlas_contains_pattern(p_query)
      or (p_query ilike '%saas%' and l.company_type ilike '%saas%')
      or exists (
        select 1 from unnest(coalesce(l.tech_stack, '{}')) as t(tag)
        where t.tag ilike public.tech_atlas_contains_pattern(p_query)
      )
      or exists (
        select 1 from public.company_jobs j
        where j.listing_id = l.id and j.is_active and j.title ilike public.tech_atlas_contains_pattern(p_query)
      )
    )
$$;

-- Every company of a hub that passes the filters, as compact rows. With role filters on, a company is kept when at
-- least one of its roles passes them and its count is those roles; otherwise the count is its active roles.
-- Returned as one jsonb value so no row cap applies. Row layout is read by src/lib/atlas/hub-engine.ts.
create or replace function public.tech_atlas_hub_companies(
  p_domain text,
  p_type text default null,
  p_stage text default null,
  p_stack text default null,
  p_query text default null,
  p_levels text[] default '{}',
  p_workplaces text[] default '{}',
  p_categories text[] default '{}',
  p_freshers boolean default false
)
returns jsonb
language sql
stable
as $$
  with base as materialized (
    select * from public.tech_atlas_hub_listings(p_domain, p_type, p_stage, p_stack, p_query)
  ),
  role_filtered as (
    select cardinality(p_levels) > 0 or cardinality(p_workplaces) > 0 or cardinality(p_categories) > 0 or p_freshers as active
  ),
  matched as (
    select j.listing_id, count(*)::int as n
    from public.company_jobs j
    join base b on b.id = j.listing_id
    where (select active from role_filtered)
      and j.is_active
      and (cardinality(p_levels) = 0 or j.role_level = any (p_levels))
      and (cardinality(p_workplaces) = 0 or j.workplace_type = any (p_workplaces))
      and (cardinality(p_categories) = 0 or j.role_category = any (p_categories))
      and (not p_freshers or j.is_fresher)
    group by j.listing_id
  )
  select coalesce(jsonb_agg(jsonb_build_array(
    b.id, b.latitude, b.longitude, b.title, b.slug, b.website, b.company_type, b.funding_stage,
    case when (select active from role_filtered) then m.n else coalesce(b.active_jobs_count, 0) end,
    b.locality, b.city, b.employee_range, b.short_description, coalesce(b.tech_stack, '{}'),
    b.address_line_1, b.careers_url, b.founded_year, b.country_code
  ) order by b.id), '[]'::jsonb)
  from base b
  left join matched m on m.listing_id = b.id
  where not (select active from role_filtered) or m.n is not null
$$;

-- Role facet counts for one hub under the company filters. Every group is counted with the other role groups applied,
-- so a chip's number is what choosing it returns.
create or replace function public.tech_atlas_hub_job_facets(
  p_domain text,
  p_type text default null,
  p_stage text default null,
  p_stack text default null,
  p_query text default null,
  p_levels text[] default '{}',
  p_workplaces text[] default '{}',
  p_categories text[] default '{}',
  p_freshers boolean default false
)
returns jsonb
language sql
stable
as $$
  with scoped as materialized (
    select j.listing_id, j.role_level, j.workplace_type, j.role_category, j.is_fresher
    from public.company_jobs j
    join public.tech_atlas_hub_listings(p_domain, p_type, p_stage, p_stack, p_query) l on l.id = j.listing_id
    where j.is_active
  ),
  by_level as (
    select role_level as k, count(*) as n from scoped
    where (cardinality(p_workplaces) = 0 or workplace_type = any (p_workplaces))
      and (cardinality(p_categories) = 0 or role_category = any (p_categories))
      and (not p_freshers or is_fresher)
    group by 1
  ),
  by_workplace as (
    select workplace_type as k, count(*) as n from scoped
    where (cardinality(p_levels) = 0 or role_level = any (p_levels))
      and (cardinality(p_categories) = 0 or role_category = any (p_categories))
      and (not p_freshers or is_fresher)
    group by 1
  ),
  by_category as (
    select role_category as k, count(*) as n from scoped
    where (cardinality(p_levels) = 0 or role_level = any (p_levels))
      and (cardinality(p_workplaces) = 0 or workplace_type = any (p_workplaces))
      and (not p_freshers or is_fresher)
    group by 1
  ),
  fresher_roles as (
    select count(*) as n from scoped
    where is_fresher
      and (cardinality(p_levels) = 0 or role_level = any (p_levels))
      and (cardinality(p_workplaces) = 0 or workplace_type = any (p_workplaces))
      and (cardinality(p_categories) = 0 or role_category = any (p_categories))
  ),
  matched as (
    select listing_id from scoped
    where (cardinality(p_levels) = 0 or role_level = any (p_levels))
      and (cardinality(p_workplaces) = 0 or workplace_type = any (p_workplaces))
      and (cardinality(p_categories) = 0 or role_category = any (p_categories))
      and (not p_freshers or is_fresher)
  )
  select jsonb_build_object(
    'levels', coalesce((select jsonb_object_agg(k, n) from by_level where k is not null), '{}'::jsonb),
    'workplaces', coalesce((select jsonb_object_agg(k, n) from by_workplace where k is not null), '{}'::jsonb),
    'categories', coalesce((select jsonb_object_agg(k, n) from by_category where k is not null), '{}'::jsonb),
    'freshers', (select n from fresher_roles),
    'roles', (select count(*) from matched),
    'companies', (select count(distinct listing_id) from matched)
  )
$$;

-- One page of the roles of a hub's filtered companies, newest first, with the total for pagination.
create or replace function public.tech_atlas_hub_jobs(
  p_domain text,
  p_type text default null,
  p_stage text default null,
  p_stack text default null,
  p_query text default null,
  p_levels text[] default '{}',
  p_workplaces text[] default '{}',
  p_categories text[] default '{}',
  p_freshers boolean default false,
  p_workplace text default null,
  p_level text default null,
  p_department text default null,
  p_search text default null,
  p_limit integer default 12,
  p_offset integer default 0
)
returns jsonb
language sql
stable
as $$
  with companies as materialized (
    select id, title, slug, website, careers_url, company_type, funding_stage, locality, city, country_code, latitude, longitude
    from public.tech_atlas_hub_listings(p_domain, p_type, p_stage, p_stack, p_query)
  ),
  roles as materialized (
    select j.id, j.listing_id, j.title, j.department, j.location_name, j.workplace_type, j.experience_level,
           j.salary_range, j.apply_url, j.posted_at, j.role_category, j.role_level, j.is_fresher,
           c.title as company_title, c.slug as company_slug, c.website as company_website,
           c.careers_url as company_careers_url, c.company_type, c.funding_stage, c.locality, c.city, c.country_code,
           c.latitude, c.longitude
    from public.company_jobs j
    join companies c on c.id = j.listing_id
    where j.is_active
      and (cardinality(p_levels) = 0 or j.role_level = any (p_levels))
      and (cardinality(p_workplaces) = 0 or j.workplace_type = any (p_workplaces))
      and (cardinality(p_categories) = 0 or j.role_category = any (p_categories))
      and (not p_freshers or j.is_fresher)
      and (p_workplace is null or j.workplace_type = p_workplace)
      and (p_level is null or lower(coalesce(j.role_level, j.experience_level)) = lower(p_level))
      and (p_department is null or j.department ilike public.tech_atlas_contains_pattern(p_department))
      and (
        p_search is null
        or j.title ilike public.tech_atlas_contains_pattern(p_search)
        or c.title ilike public.tech_atlas_contains_pattern(p_search)
        or j.department ilike public.tech_atlas_contains_pattern(p_search)
        or j.location_name ilike public.tech_atlas_contains_pattern(p_search)
      )
  )
  select jsonb_build_object(
    'total', (select count(*) from roles),
    'jobs', coalesce((
      select jsonb_agg(to_jsonb(page) order by page.posted_at desc nulls last, page.id)
      from (
        select * from roles
        order by posted_at desc nulls last, id
        limit greatest(1, least(p_limit, 100))
        offset greatest(0, p_offset)
      ) page
    ), '[]'::jsonb)
  )
$$;

-- Company, hiring-company and role totals per hub, plus the number of distinct open roles across every hub
-- (a company listed in several hubs shares one job board, so its roles count once there).
create or replace function public.tech_atlas_hub_summary()
returns jsonb
language sql
stable
as $$
  with scoped as (
    select d.slug, l.id, coalesce(l.active_jobs_count, 0) as jobs
    from public.listings l
    join public.domains d on d.id = l.domain_id
    where l.status = 'published'
      and l.company_type is not null
      and l.latitude is not null
      and l.longitude is not null
  ),
  per_domain as (
    select slug, count(*) as companies, count(*) filter (where jobs > 0) as hiring, sum(jobs) as roles
    from scoped
    group by slug
  )
  select jsonb_build_object(
    'domains', coalesce((
      select jsonb_object_agg(slug, jsonb_build_object('companies', companies, 'hiring', hiring, 'roles', roles))
      from per_domain
    ), '{}'::jsonb),
    'uniqueRoles', (
      select count(distinct j.apply_url)
      from public.company_jobs j
      join scoped s on s.id = j.listing_id
      where j.is_active
    )
  )
$$;

-- Replaces a listing's synced roles in one transaction: roles missing from the feed and legacy rows without an ATS id
-- are closed, incoming roles are de-duplicated by ATS id and apply URL and upserted, and the listing's counts are set.
create or replace function public.sync_listing_jobs(
  p_listing_id uuid,
  p_jobs jsonb,
  p_reported_total integer default null
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_tenant uuid;
  v_closed integer;
  v_upserted integer;
  v_active integer;
begin
  if jsonb_typeof(p_jobs) is distinct from 'array' then
    raise exception 'p_jobs must be a JSON array';
  end if;

  select tenant_id into v_tenant from public.listings where id = p_listing_id for update;
  if not found then
    raise exception 'Listing % does not exist', p_listing_id;
  end if;

  drop table if exists pg_temp.incoming_jobs;
  create temporary table incoming_jobs on commit drop as
  with parsed as (
    select
      nullif(btrim(x.ats_job_id), '') as ats_job_id,
      nullif(btrim(x.title), '') as title,
      nullif(btrim(x.department), '') as department,
      coalesce(nullif(btrim(x.location_name), ''), 'Unspecified') as location_name,
      case when x.workplace_type in ('on_site', 'hybrid', 'remote') then x.workplace_type end as workplace_type,
      nullif(btrim(x.apply_url), '') as apply_url,
      x.posted_at,
      x.ord
    from rows from (
      jsonb_to_recordset(p_jobs) as (
        ats_job_id text, title text, department text, location_name text, workplace_type text, apply_url text,
        posted_at timestamptz
      )
    ) with ordinality as x(ats_job_id, title, department, location_name, workplace_type, apply_url, posted_at, ord)
  ),
  unique_ats as (
    select distinct on (ats_job_id) * from parsed
    where ats_job_id is not null and title is not null and apply_url is not null
    order by ats_job_id, ord
  )
  select distinct on (apply_url) * from unique_ats order by apply_url, ord;

  -- Close everything that is not exactly an incoming role first, so reactivated rows never collide on apply URL.
  update public.company_jobs j
  set is_active = false, updated_at = timezone('utc', now())
  where j.listing_id = p_listing_id
    and j.is_active
    and not exists (
      select 1 from incoming_jobs i where i.ats_job_id = j.ats_job_id and i.apply_url = j.apply_url
    );
  get diagnostics v_closed = row_count;

  insert into public.company_jobs as j (
    tenant_id, listing_id, ats_job_id, title, department, location_name, workplace_type, experience_level,
    apply_url, posted_at, is_active, last_synced_at, updated_at
  )
  select
    v_tenant, p_listing_id, i.ats_job_id, i.title, i.department, i.location_name, coalesce(i.workplace_type, 'hybrid'),
    'mid', i.apply_url, coalesce(i.posted_at, timezone('utc', now())), true, timezone('utc', now()), timezone('utc', now())
  from incoming_jobs i
  order by i.ord
  on conflict (listing_id, ats_job_id) where ats_job_id is not null do update
  set title = excluded.title,
      department = excluded.department,
      location_name = excluded.location_name,
      workplace_type = excluded.workplace_type,
      apply_url = excluded.apply_url,
      posted_at = coalesce((select i.posted_at from incoming_jobs i where i.ats_job_id = excluded.ats_job_id), j.posted_at),
      is_active = true,
      last_synced_at = excluded.last_synced_at,
      updated_at = excluded.updated_at;
  get diagnostics v_upserted = row_count;

  select count(*) into v_active from public.company_jobs where listing_id = p_listing_id and is_active;

  update public.listings
  set active_jobs_count = v_active,
      ats_open_roles_count = greatest(coalesce(p_reported_total, v_active), v_active),
      updated_at = timezone('utc', now())
  where id = p_listing_id;

  return jsonb_build_object('active', v_active, 'upserted', v_upserted, 'closed', v_closed);
end;
$$;

-- Clean existing data: keep one active row per listing and apply URL (prefer an ATS id, then the newest), then make
-- every active_jobs_count exact.
with ranked as (
  select id,
         row_number() over (
           partition by listing_id, apply_url
           order by (ats_job_id is not null) desc, posted_at desc nulls last, updated_at desc, id
         ) as rn
  from public.company_jobs
  where is_active and listing_id is not null
)
update public.company_jobs j
set is_active = false, updated_at = timezone('utc', now())
from ranked r
where j.id = r.id and r.rn > 1;

update public.listings l
set active_jobs_count = c.n
from (
  select l2.id, count(j.id)::int as n
  from public.listings l2
  left join public.company_jobs j on j.listing_id = l2.id and j.is_active
  group by l2.id
) c
where c.id = l.id and coalesce(l.active_jobs_count, -1) <> c.n;

create unique index if not exists company_jobs_active_apply_url_key
  on public.company_jobs (listing_id, apply_url)
  where is_active and listing_id is not null;

revoke all on function public.sync_listing_jobs(uuid, jsonb, integer) from public, anon, authenticated;
grant execute on function public.sync_listing_jobs(uuid, jsonb, integer) to service_role;

grant execute on function public.tech_atlas_contains_pattern(text) to anon, authenticated, service_role;
grant execute on function public.tech_atlas_hub_listings(text, text, text, text, text) to anon, authenticated, service_role;
grant execute on function public.tech_atlas_hub_companies(text, text, text, text, text, text[], text[], text[], boolean) to anon, authenticated, service_role;
grant execute on function public.tech_atlas_hub_job_facets(text, text, text, text, text, text[], text[], text[], boolean) to anon, authenticated, service_role;
grant execute on function public.tech_atlas_hub_jobs(text, text, text, text, text, text[], text[], text[], boolean, text, text, text, text, integer, integer) to anon, authenticated, service_role;
grant execute on function public.tech_atlas_hub_summary() to anon, authenticated, service_role;
