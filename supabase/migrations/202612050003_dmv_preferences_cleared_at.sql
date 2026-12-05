-- DMV 偏好表加 cleared_at：用户清空学习数据的时间点。
-- 跨设备合并时，早于这个时间点的学习状态一律视为已清空，不再被旧设备「复活」。

alter table public.dmv_user_preferences
  add column if not exists cleared_at timestamptz;
