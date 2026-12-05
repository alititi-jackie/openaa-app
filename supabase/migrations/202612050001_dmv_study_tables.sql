-- DMV 登录版学习数据：错题/收藏/掌握状态、练习进度、模考成绩。
-- 题目本身不入数据库，题库唯一数据源是仓库文件 data/dmv/openaa-ny-dmv-questions-v1.json。
-- 这里只存「每个用户学得怎么样」：question_key = 题库 legacyId（纽约题为 "1".."150"）。

create table public.dmv_question_states (
  user_id uuid not null references auth.users (id) on delete cascade,
  state_code text not null default 'NY',
  question_key text not null,
  is_wrong boolean not null default false,
  is_favorite boolean not null default false,
  correct_streak integer not null default 0,
  times_answered integer not null default 0,
  times_correct integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, state_code, question_key)
);

alter table public.dmv_question_states enable row level security;

create policy "Users can manage own dmv question states"
  on public.dmv_question_states for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table public.dmv_practice_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  state_code text not null default 'NY',
  snapshot jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, state_code)
);

alter table public.dmv_practice_progress enable row level security;

create policy "Users can manage own dmv practice progress"
  on public.dmv_practice_progress for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table public.dmv_exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  state_code text not null default 'NY',
  total integer not null,
  correct integer not null,
  sign_correct integer not null default 0,
  sign_total integer not null default 0,
  passed boolean not null default false,
  duration_seconds integer not null default 0,
  created_at timestamptz not null default now()
);

create index dmv_exam_attempts_user_created_idx
  on public.dmv_exam_attempts (user_id, state_code, created_at desc);

alter table public.dmv_exam_attempts enable row level security;

create policy "Users can manage own dmv exam attempts"
  on public.dmv_exam_attempts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
