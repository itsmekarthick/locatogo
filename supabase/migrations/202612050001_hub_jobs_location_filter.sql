-- Scope Jobs tab queries to the selected hub's location by default (while still letting callers opt into all
-- company office locations via p_location = 'all') and match Jobs tab department filters against role_category.

create or replace function public.tech_atlas_job_matches_hub(p_location text, p_domain text)
returns boolean
language sql
immutable
as $$
  select case
    when p_domain is null or btrim(p_domain) = '' then true
    when p_location is null or btrim(p_location) = '' then false
    else case lower(btrim(p_domain))
      when 'bangalore' then p_location ~* 'bangalore|bengaluru|\mblr\M|whitefield|electronic city|koramangala|bellandur|adugodi|indiranagar|marathahalli|kadubeesanahalli|manyata|domlur|hebbal|harlur|sarjapur|hsr layout|jayanagar|jp nagar|yelahanka|mg road|ulsoor|ecospace|outer ring road|\morr\M|bagmane|devanahalli|mahadevapura|hoodi|bommanahalli'
      when 'hyderabad' then p_location ~* 'hyderabad|secunderabad|\mhyd\M|hitec|gachibowli|madhapur|kondapur|financial district|raidurg|nanakramguda|kokapet|begumpet|jubilee hills|banjara hills|manikonda|kukatpally|miyapur|pocharam|shamshabad'
      when 'chennai' then p_location ~* 'chennai|madras|\mmaa\M|\momr\M|sholinganallur|taramani|siruseri|guindy|perungudi|tidel|guduvanchery|thoraipakkam|karapakkam|velachery|adyar|nungambakkam|ambattur|porur|tambaram|navalur|ramapuram|vadapalani|alwarpet|teynampet|kotturpuram|egmore'
      when 'mumbai' then p_location ~* 'mumbai|navi mumbai|thane|bombay|\mbkc\M|bandra|powai|andheri|lower parel|vikhroli|goregaon|ghansoli|malad|worli|nariman point|seepz|chakala|dadar|airoli|belapur|vashi|turbhe|mahape|kurla|santacruz|prabhadevi'
      when 'delhi' then p_location ~* 'delhi|gurugram|gurgaon|noida|greater noida|cyber city|cyberhub|faridabad|udyog vihar|connaught place|\mncr\M|aerocity|saket|okhla|golf course road|sohna road|ghaziabad'
      when 'pune' then p_location ~* 'pune|hinjewadi|kharadi|magarpatta|baner|balewadi|yerwada|kalyani nagar|viman nagar|wakad|hadapsar|aundh|pimpri|chinchwad|shivajinagar|koregaon park'
      when 'kolkata' then p_location ~* 'kolkata|calcutta|salt lake|rajarhat|new town|sector v|bantala'
      when 'kochi' then p_location ~* 'kochi|cochin|infopark|kakkanad|smartcity|ernakulam'
      when 'siliconvalley' then p_location ~* 'san francisco|\msf\M|silicon valley|bay area|palo alto|mountain view|sunnyvale|san jose|menlo park|santa clara|cupertino|redwood city|san mateo|fremont|foster city|south san francisco|oakland|berkeley|milpitas|burlingame|los gatos|campbell|pleasanton|san ramon|walnut creek|emeryville'
      when 'new-york' then p_location ~* 'new york|\mnyc\M|manhattan|brooklyn|queens|\mny\M|jersey city|hoboken|long island city'
      when 'seattle' then p_location ~* 'seattle|bellevue|redmond|kirkland|everett|bothell|tukwila|\mwa\M'
      when 'austin' then p_location ~* '\maustin\M|round rock|cedar park'
      when 'boston' then p_location ~* '\mboston\M|somerville|waltham|needham|cambridge.*(\mma\M|massachusetts)'
      when 'los-angeles' then p_location ~* 'los angeles|santa monica|culver city|burbank|pasadena|el segundo|playa vista|beverly hills|irvine|costa mesa|long beach|hollywood|venice.*(\mca\M|california)'
      when 'chicago' then p_location ~* 'chicago|evanston|naperville|oak brook|schaumburg'
      when 'denver' then p_location ~* 'denver|boulder|broomfield|greenwood village|littleton'
      when 'atlanta' then p_location ~* 'atlanta|alpharetta|marietta|sandy springs|dunwoody|norcross|peachtree'
      when 'san-diego' then p_location ~* 'san diego|la jolla|carlsbad|encinitas|del mar|sorrento valley'
      when 'london' then p_location ~* 'london|shoreditch|canary wharf|farringdon|king''?s cross|paddington'
      when 'toronto' then p_location ~* 'toronto|mississauga|markham|north york|brampton|vaughan|oakville|scarborough'
      when 'vancouver' then p_location ~* 'vancouver|burnaby|surrey.*(\mbc\M|british columbia)|richmond.*(\mbc\M|british columbia)'
      when 'montreal' then p_location ~* 'montr[eé]al|laval'
      when 'waterloo' then p_location ~* 'waterloo|kitchener|guelph|cambridge.*(\mon\M|ontario)'
      when 'ottawa' then p_location ~* 'ottawa|kanata|nepean'
      when 'calgary' then p_location ~* 'calgary'
      when 'berlin' then p_location ~* 'berlin|potsdam'
      when 'munich' then p_location ~* 'munich|m[uü]nchen|garching|unterf[oö]hring'
      when 'frankfurt' then p_location ~* 'frankfurt|eschborn|offenbach'
      when 'hamburg' then p_location ~* 'hamburg'
      when 'singapore' then p_location ~* 'singapore|\msg\M|one-north|jurong|changi|marina bay'
      when 'dubai' then p_location ~* 'dubai|\mdic\M|\mjlt\M|\mdifc\M'
      when 'abu-dhabi' then p_location ~* 'abu dhabi|masdar|yas island'
      when 'sharjah' then p_location ~* 'sharjah'
      when 'ras-al-khaimah' then p_location ~* 'ras al[- ]khaimah'
      when 'paris' then p_location ~* 'paris|la d[eé]fense|neuilly|boulogne-billancourt|levallois|issy-les-moulineaux'
      when 'lyon' then p_location ~* '\mlyon\M|villeurbanne'
      when 'toulouse' then p_location ~* 'toulouse|blagnac'
      when 'bordeaux' then p_location ~* 'bordeaux|pessac|m[eé]rignac'
      when 'marseille' then p_location ~* 'marseille|aix-en-provence'
      when 'nantes' then p_location ~* 'nantes|carquefou'
      when 'amsterdam' then p_location ~* 'amsterdam|schiphol|amstelveen|haarlem'
      when 'rotterdam' then p_location ~* 'rotterdam|delft'
      when 'eindhoven' then p_location ~* 'eindhoven|veldhoven'
      when 'dublin' then p_location ~* 'dublin|sandyford|leopardstown|blackrock.*ireland'
      when 'cork' then p_location ~* '\mcork\M'
      when 'tokyo' then p_location ~* 'tokyo|shibuya|shinjuku|minato|roppongi|chiyoda'
      when 'osaka' then p_location ~* 'osaka'
      when 'sydney' then p_location ~* 'sydney|\mnsw\M|parramatta|surry hills'
      when 'melbourne' then p_location ~* 'melbourne|\mvic\M'
      when 'brisbane' then p_location ~* 'brisbane|\mqld\M'
      else lower(p_location) like '%' || replace(lower(btrim(p_domain)), '-', ' ') || '%'
    end
  end
$$;

drop function if exists public.tech_atlas_hub_jobs(
  text, text, text, text, text, text[], text[], text[], boolean, text, text, text, text, integer, integer
);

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
  p_offset integer default 0,
  p_location text default 'hub'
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
      and (
        coalesce(nullif(lower(btrim(p_location)), ''), 'hub') = 'all'
        or (
          coalesce(nullif(lower(btrim(p_location)), ''), 'hub') = 'hub'
          and public.tech_atlas_job_matches_hub(j.location_name, p_domain)
        )
        or (
          coalesce(nullif(lower(btrim(p_location)), ''), 'hub') not in ('hub', 'all')
          and j.location_name ilike public.tech_atlas_contains_pattern(p_location)
        )
      )
      and (cardinality(p_levels) = 0 or j.role_level = any (p_levels))
      and (cardinality(p_workplaces) = 0 or j.workplace_type = any (p_workplaces))
      and (cardinality(p_categories) = 0 or j.role_category = any (p_categories))
      and (not p_freshers or j.is_fresher)
      and (p_workplace is null or j.workplace_type = p_workplace)
      and (p_level is null or lower(coalesce(j.role_level, j.experience_level)) = lower(p_level))
      and (
        p_department is null
        or j.department ilike public.tech_atlas_contains_pattern(p_department)
        or case lower(p_department)
             when 'engineering' then j.role_category in (
               'engineering', 'backend', 'frontend', 'fullstack', 'mobile',
               'devops', 'security', 'qa', 'hardware', 'eng_management'
             )
             when 'data' then j.role_category in ('data', 'ml_ai')
             else j.role_category = lower(p_department)
           end
      )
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

grant execute on function public.tech_atlas_job_matches_hub(text, text) to anon, authenticated, service_role;
grant execute on function public.tech_atlas_hub_jobs(
  text, text, text, text, text, text[], text[], text[], boolean, text, text, text, text, integer, integer, text
) to anon, authenticated, service_role;
