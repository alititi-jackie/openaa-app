-- DMV 登录版用户偏好：题目语言（zh/bi/en）跟账号走，换设备登录自动同步。
-- 学习数据清空（清空学习数据）不清这张表，语言是偏好不是学习记录。

create table public.dmv_user_preferences (
  user_id uuid not null references auth.users (id) on delete cascade,
  state_code text not null default 'NY',
  lang text not null default 'zh' check (lang in ('zh', 'bi', 'en')),
  updated_at timestamptz not null default now(),
  primary key (user_id, state_code)
);

alter table public.dmv_user_preferences enable row level security;

create policy "Users can manage own dmv preferences"
  on public.dmv_user_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
