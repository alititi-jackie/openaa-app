-- Expand the explicitly approved sites without changing existing event data or the main-site dashboard.
begin;
alter table public.site_page_views drop constraint site_page_views_site_check;
alter table public.site_page_views add constraint site_page_views_site_check check (site in ('openaa','go','en','nav','dmv','tools','box','number'));

create or replace function public.get_unified_analytics(p_site text default null, p_period text default '7')
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  today date := (now() at time zone 'America/New_York')::date;
  first_day date;
  end_day date;
  result jsonb;
begin
  if not public.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  if p_site is not null and p_site not in ('openaa','go','en','nav','dmv','tools','box','number') then raise exception 'Invalid site'; end if;
  if p_period is null or p_period not in ('today','yesterday','7','30') then raise exception 'Invalid period'; end if;
  first_day := case p_period when 'today' then today when 'yesterday' then today - 1 when '7' then today - 6 else today - 29 end;
  end_day := case when p_period = 'yesterday' then today else today + 1 end;
  with views as materialized (
    select site, path, title, created_at, country, region, device_type, browser, operating_system,
      site || ':' || case when visitor_id is not null then 'v:' || visitor_id else 'u:' || user_id::text end as actor,
      (created_at at time zone 'America/New_York')::date as day,
      coalesce(nullif(regexp_replace(split_part(split_part(referrer, '?', 1), '#', 1), '^https?://([^/]+).*$', '\1'), ''), '直接访问 / 未知') as source
    from public.site_page_views
    where created_at >= (first_day::timestamp at time zone 'America/New_York')
      and created_at < least(now(), end_day::timestamp at time zone 'America/New_York')
      and (p_site is null or site = p_site)
  ), daily as (
    select day, count(*) as views, count(distinct actor) as visitors from views group by day
  ), calendar as (
    select first_day + n as day from generate_series(0, end_day - first_day - 1) as n
  ), pages as (
    select site, path, max(title) as title, count(*) as views, count(distinct actor) as visitors
    from views group by site, path order by count(*) desc, site, path limit 50
  ), sites as (
    select site as label, count(*) as views, count(distinct actor) as visitors from views group by site order by count(*) desc
  ), dimensions as (
    select 'sources' as dimension, source as label, count(*) as views from views group by source
    union all select 'devices', coalesce(device_type, '未知'), count(*) from views group by device_type
    union all select 'countries', coalesce(country, '未知'), count(*) from views group by country
    union all select 'regions', coalesce(country || ' / ' || region, '未知'), count(*) from views group by country, region
    union all select 'browsers', coalesce(browser, '未知'), count(*) from views group by browser
    union all select 'systems', coalesce(operating_system, '未知'), count(*) from views group by operating_system
  ), ranked as (
    select *, row_number() over (partition by dimension order by views desc, label) as rank from dimensions
  ), grouped as (
    select dimension, jsonb_agg(jsonb_build_object('label',label,'views',views) order by views desc, label) as items
    from ranked where rank <= 20 group by dimension
  )
  select jsonb_build_object(
    'views', (select count(*) from views), 'visitors', (select count(distinct actor) from views),
    'startDate', first_day, 'endDate', end_day - 1,
    'daily', (select jsonb_agg(jsonb_build_object('day', c.day, 'views', coalesce(d.views,0), 'visitors',coalesce(d.visitors,0)) order by c.day) from calendar c left join daily d using(day)),
    'pages', coalesce((select jsonb_agg(to_jsonb(p) order by views desc, site, path) from pages p),'[]'::jsonb),
    'sites', coalesce((select jsonb_agg(to_jsonb(s) order by views desc, label) from sites s),'[]'::jsonb),
    'dimensions', coalesce((select jsonb_object_agg(dimension,items) from grouped),'{}'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function public.get_unified_analytics(text,text) from public, anon;
grant execute on function public.get_unified_analytics(text,text) to authenticated;

commit;
