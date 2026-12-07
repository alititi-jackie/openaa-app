-- Reorder a single complete list. Keep the existing positions unless there are ties.
create or replace function public.reorder_admin_navigation(
  list_kind text, group_id uuid, previous_ids uuid[], next_ids uuid[]
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  relation_name text;
  secondary_key text := 'title';
  scope_filter text := 'true';
  actual_ids uuid[];
  positions integer[];
begin
  if list_kind = 'categories' then
    relation_name := 'navigation_categories';
    secondary_key := 'name';
  elsif list_kind = 'public' then
    relation_name := 'navigation_links';
    scope_filter := 'category_id = $1 and deleted_at is null';
  elsif list_kind = 'top' then
    relation_name := 'top_quick_links';
  else raise exception 'Invalid navigation list';
  end if;
  if not coalesce(public.has_admin_module('navigation') and
    public.has_admin_permission(case when list_kind='top' then 'manage_top_links' else 'manage_navigation' end),false)
  then raise exception 'Permission denied'; end if;

  execute format('select array_agg(id order by sort_order,%1$I,id),array_agg(sort_order order by sort_order,%1$I,id)
    from (select id,sort_order,%1$I from public.%2$I where %3$s order by id for update) locked',
    secondary_key, relation_name, scope_filter)
    into actual_ids, positions using group_id;
  if actual_ids is null or previous_ids is distinct from actual_ids or
     cardinality(next_ids) is distinct from cardinality(actual_ids) or not(next_ids @> actual_ids and actual_ids @> next_ids)
  then raise exception 'Navigation list changed'; end if;
  if (select count(distinct n) from unnest(positions) n) <> cardinality(positions) then
    positions := array(select n*10 from generate_series(1,cardinality(actual_ids)) n);
  end if;
  execute format('update public.%I t set sort_order = a.pos,updated_at=now()
    from unnest($1,$2) as a(id,pos) where t.id=a.id and t.sort_order is distinct from a.pos', relation_name)
    using next_ids, positions;
end;
$$;
revoke all on function public.reorder_admin_navigation(text,uuid,uuid[],uuid[]) from public,anon;
grant execute on function public.reorder_admin_navigation(text,uuid,uuid[],uuid[]) to authenticated;
