-- DMV 分享成绩图卡：是否在图卡上显示用户名（昵称）。默认不显示，
-- 用户在分享弹窗里修改后按账号保存，下次分享沿用上次选择（与 lang 同表同模式）。

alter table public.dmv_user_preferences
  add column if not exists share_show_name boolean not null default false;

comment on column public.dmv_user_preferences.share_show_name is 'DMV 分享成绩图卡时是否显示用户名（昵称），默认不显示；用户在分享弹窗里改过后按账号保存。';
