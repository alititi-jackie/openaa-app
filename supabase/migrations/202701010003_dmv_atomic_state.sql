-- Atomic study-state saves and clears, with the same per-user lock.
-- SECURITY INVOKER preserves existing RLS; the caller must match auth.uid().
create or replace function public.save_dmv_study_state(
  p_owner uuid, p_states jsonb, p_progress jsonb, p_lang text,
  p_share_show_name boolean, p_expected_cleared_at timestamptz
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_cleared_at timestamptz;
  v_now timestamptz;
begin
  if auth.uid() is null or p_owner is distinct from auth.uid() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_states is null or pg_catalog.jsonb_typeof(p_states) <> 'array' then
    raise exception 'invalid states' using errcode = '22023';
  end if;
  if pg_catalog.jsonb_array_length(p_states) > 300 or
     (p_progress is not null and (pg_catalog.jsonb_typeof(p_progress) <> 'object' or pg_catalog.octet_length(p_progress::text) > 65536)) or
     (p_lang is not null and p_lang not in ('zh','bi','en')) then
    raise exception 'invalid study data' using errcode = '22023';
  end if;
  if exists (
    select 1 from pg_catalog.jsonb_to_recordset(p_states) as s("questionKey" text,"isWrong" boolean,"isFavorite" boolean,"correctStreak" integer,"timesAnswered" integer,"timesCorrect" integer)
    where s."questionKey" is null or pg_catalog.length(s."questionKey") not between 1 and 64
      or s."isWrong" is null or s."isFavorite" is null
      or s."correctStreak" is null or s."correctStreak" not between 0 and 100000
      or s."timesAnswered" is null or s."timesAnswered" not between 0 and 100000
      or s."timesCorrect" is null or s."timesCorrect" not between 0 and 100000
  ) then raise exception 'invalid state row' using errcode = '22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text, 0));
  select cleared_at into v_cleared_at from public.dmv_user_preferences where user_id = p_owner and state_code = 'NY';
  if (pg_catalog.jsonb_array_length(p_states) > 0 or p_progress is not null)
     and v_cleared_at is distinct from p_expected_cleared_at then
    raise exception 'study state was cleared' using errcode = '40001';
  end if;
  v_now := pg_catalog.clock_timestamp();
  insert into public.dmv_question_states (user_id,state_code,question_key,is_wrong,is_favorite,correct_streak,times_answered,times_correct,updated_at)
  select p_owner,'NY',s."questionKey",s."isWrong",s."isFavorite",s."correctStreak",s."timesAnswered",s."timesCorrect",v_now
  from pg_catalog.jsonb_to_recordset(p_states) as s("questionKey" text,"isWrong" boolean,"isFavorite" boolean,"correctStreak" integer,"timesAnswered" integer,"timesCorrect" integer)
  on conflict (user_id,state_code,question_key) do update set
    is_wrong=excluded.is_wrong,is_favorite=excluded.is_favorite,correct_streak=excluded.correct_streak,
    times_answered=excluded.times_answered,times_correct=excluded.times_correct,updated_at=excluded.updated_at;
  if p_progress is not null then
    insert into public.dmv_practice_progress(user_id,state_code,snapshot,updated_at)
      values(p_owner,'NY',p_progress,v_now)
    on conflict(user_id,state_code) do update set snapshot=excluded.snapshot,updated_at=excluded.updated_at;
  end if;
  if p_lang is not null or p_share_show_name is not null then
    insert into public.dmv_user_preferences(user_id,state_code,lang,share_show_name,updated_at)
      values(p_owner,'NY',coalesce(p_lang,'zh'),coalesce(p_share_show_name,false),v_now)
    on conflict(user_id,state_code) do update set lang=coalesce(p_lang,dmv_user_preferences.lang),
      share_show_name=coalesce(p_share_show_name,dmv_user_preferences.share_show_name),updated_at=excluded.updated_at;
  end if;
end;
$$;

create or replace function public.clear_dmv_study_state(p_owner uuid)
returns timestamptz language plpgsql security invoker set search_path = '' as $$
declare v_now timestamptz;
begin
  if auth.uid() is null or p_owner is distinct from auth.uid() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text, 0));
  v_now := pg_catalog.clock_timestamp();
  delete from public.dmv_question_states where user_id=p_owner and state_code='NY';
  delete from public.dmv_practice_progress where user_id=p_owner and state_code='NY';
  insert into public.dmv_user_preferences(user_id,state_code,cleared_at,updated_at)
    values(p_owner,'NY',v_now,v_now)
  on conflict(user_id,state_code) do update set cleared_at=excluded.cleared_at,updated_at=excluded.updated_at;
  return v_now;
end;
$$;
revoke execute on function public.save_dmv_study_state(uuid,jsonb,jsonb,text,boolean,timestamptz) from public, anon;
revoke execute on function public.clear_dmv_study_state(uuid) from public, anon;
grant execute on function public.save_dmv_study_state(uuid,jsonb,jsonb,text,boolean,timestamptz) to authenticated;
grant execute on function public.clear_dmv_study_state(uuid) to authenticated;
