-- Main-site registered user metrics and paginated, read-only drill-downs.
create or replace function public.get_dashboard_user_activity(p_kind text default 'summary', p_page integer default 1)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  as_of timestamptz := now();
  local_day date := (now() at time zone 'America/New_York')::date;
  today_start timestamptz := local_day::timestamp at time zone 'America/New_York';
  week_start timestamptz := (local_day - 6)::timestamp at time zone 'America/New_York';
  month_start timestamptz := (local_day - 29)::timestamp at time zone 'America/New_York';
  online_start timestamptz := as_of - interval '5 minutes';
  result jsonb;
begin
  if not coalesce(public.is_admin() and public.has_admin_module('users') and public.has_admin_permission('view_users'), false) then
    raise exception 'User management permission required' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('summary','login','online','new','today','week','month') or p_page is null or p_page < 1 or p_page > 1000000 then
    raise exception 'Invalid user activity query' using errcode = '22023';
  end if;

  with activity as materialized (
    select user_id, max(created_at) as last_seen
    from public.site_page_views
    where site = 'openaa' and user_id is not null
      and created_at >= (case when p_kind = 'online' then online_start when p_kind in ('login','new','today') then least(today_start, online_start) when p_kind = 'week' then week_start else month_start end)
      and created_at <= as_of
    group by user_id
  ), people as (
    select p.id, p.nickname, p.last_login_at, p.created_at, a.last_seen,
      coalesce(a.last_seen >= online_start, false) as online
    from public.profiles p left join activity a on a.user_id = p.id
  ), matches as materialized (
    select *, case p_kind when 'login' then last_login_at when 'new' then created_at else last_seen end as sort_at
    from people
    where case p_kind
      when 'login' then last_login_at >= today_start and last_login_at <= as_of
      when 'new' then created_at >= today_start and created_at <= as_of
      when 'online' then online
      when 'today' then last_seen >= today_start
      when 'week' then last_seen >= week_start
      when 'month' then last_seen >= month_start
      else false end
  ), page_rows as (
    select * from matches order by sort_at desc, id
    limit 20 offset ((p_page - 1)::bigint * 20)
  )
  select case when p_kind = 'summary' then
    (select jsonb_build_object(
      'todayLogins', count(*) filter (where last_login_at >= today_start and last_login_at <= as_of),
      'todayNewUsers', count(*) filter (where created_at >= today_start and created_at <= as_of),
      'totalUsers', count(*),
      'todayActiveUsers', count(*) filter (where last_seen >= today_start),
      'sevenDayActiveUsers', count(*) filter (where last_seen >= week_start),
      'thirtyDayActiveUsers', count(*) filter (where last_seen >= month_start)
    ) from people)
  else jsonb_build_object(
    'total', (select count(*) from matches),
    'anonymous', case when p_kind = 'online' then (
      select count(distinct visitor_id) from public.site_page_views
      where site = 'openaa' and user_id is null and created_at >= online_start and created_at <= as_of
    ) else 0 end,
    'asOf', as_of,
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'nickname', nickname, 'lastLoginAt', last_login_at,
      'createdAt', created_at, 'lastSeen', last_seen, 'online', online
    ) order by sort_at desc, id) from page_rows), '[]'::jsonb)
  ) end into result;
  return result;
end;
$$;

revoke all on function public.get_dashboard_user_activity(text,integer) from public, anon;
grant execute on function public.get_dashboard_user_activity(text,integer) to authenticated;
