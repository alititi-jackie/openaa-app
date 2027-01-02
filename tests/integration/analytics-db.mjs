// Run with PGLITE_MODULE pointing to an installed @electric-sql/pglite entry point.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { PGlite } = await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const db = new PGlite();
await db.exec(`
create role anon; create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql as $$ select null::uuid $$;
create table public.profiles(id uuid primary key, nickname text, last_login_at timestamptz, created_at timestamptz default now());
alter table public.profiles enable row level security;
create policy read_profiles on public.profiles for select using (current_setting('test.users',true) = 'yes');
grant select on public.profiles to authenticated;
create function public.is_admin() returns boolean language sql as $$ select current_setting('test.admin',true) = 'yes' $$;
create function public.has_admin_permission(text) returns boolean language sql as $$ select current_setting('test.users',true) = 'yes' $$;
create function public.has_admin_module(text) returns boolean language sql as $$ select current_setting('test.module',true) = 'yes' $$;
grant usage on schema public to authenticated, anon;
`);
for (const name of ['025_add_site_page_views.sql','030_analytics_summary.sql','031_restrict_page_view_inserts.sql','033_unified_analytics.sql','202701010001_dashboard_user_activity.sql','202701010002_extend_family_analytics.sql']) {
  await db.exec(await readFile(new URL('../../supabase/migrations/'+name, import.meta.url),'utf8'));
}
await db.exec(`set test.admin = 'yes';
insert into site_page_views(path,visitor_id,site,created_at,referrer) values
('/same','browser-one','openaa',now(),'https://google.com/search?q=secret'),
('/same','browser-one','openaa',now(),null),
('/same','browser-one','dmv',now(),'google.com'),
('/old','old','tools',now()-interval '40 days',null);
set role authenticated;`);
const report = (site = null, period = '7') => db.query('select get_unified_analytics($1,$2) as report',[site,period]).then(r=>r.rows[0].report);
let result = await report();
assert.equal(result.views,3); assert.equal(result.visitors,2); assert.equal(result.pages.length,2); assert.equal(result.daily.length,7);
assert.equal(result.dimensions.sources.find(r=>r.label==='google.com').views,2);
assert.equal((await report('openaa')).visitors,1);
assert.equal((await report('tools','30')).views,0);
assert.equal((await report(null,'yesterday')).daily.length,1);
let legacy=await db.query("select get_site_analytics_summary(now()-interval '1 day',now()-interval '7 days',now()-interval '5 minutes') as report");
assert.equal(legacy.rows[0].report.todayViews,2);
await assert.rejects(report('evil'));
await db.exec("set test.admin = 'no'");
await assert.rejects(report(), /Administrator required/);
assert.equal((await db.query('select * from site_page_views')).rows.length,0);
await assert.rejects(db.exec("insert into site_page_views(path,visitor_id) values('/bad','bad')"));
await db.exec('reset role; set role anon');
await assert.rejects(report());
await db.exec("reset role; set test.admin = 'yes'");
await db.exec("insert into site_page_views(path,visitor_id,site,event_id) values('/x','id','dmv','11111111-1111-4111-8111-111111111111')");
await assert.rejects(db.exec("insert into site_page_views(path,visitor_id,site,event_id) values('/x','id','dmv','11111111-1111-4111-8111-111111111111')"));
for (const [first,last,hours] of [['2026-03-08','2026-03-09',23],['2026-11-01','2026-11-02',25]]) {
 const { rows } = await db.query("select extract(epoch from (($2::timestamp at time zone 'America/New_York') - ($1::timestamp at time zone 'America/New_York')))/3600 as hours",[first,last]);
 assert.equal(Number(rows[0].hours),hours);
}
console.log('PASS: migration, site separation, distinct UV, zero filling, referrer privacy, legacy dashboard, RLS, anonymous rejection, dedupe and DST');
// User details must require both module and view permission, even through direct RPC.
await db.exec(`reset role; set test.admin = 'yes'; set test.users = 'yes'; set test.module = 'yes';
insert into profiles(id,nickname,last_login_at,created_at) values
('00000000-0000-4000-8000-000000000001','Today',now(),now()),
('00000000-0000-4000-8000-000000000002','Returning',now()-interval '10 days',now()-interval '10 days'),
('00000000-0000-4000-8000-000000000003','Month',now()-interval '20 days',now()-interval '20 days'),
('00000000-0000-4000-8000-000000000004','Subsite',now()-interval '40 days',now()-interval '40 days');
insert into site_page_views(path,visitor_id,user_id,site,created_at) values
('/a','browser-1','00000000-0000-4000-8000-000000000001','openaa',now()),
('/b','browser-2','00000000-0000-4000-8000-000000000001','openaa',now()),
('/a','browser-3','00000000-0000-4000-8000-000000000002','openaa',now()-interval '2 days'),
('/a','browser-4','00000000-0000-4000-8000-000000000003','openaa',now()-interval '20 days'),
('/a','browser-5','00000000-0000-4000-8000-000000000004','dmv',now());
set role authenticated;`);
const userActivity = (kind='summary',page=1) => db.query('select get_dashboard_user_activity($1,$2) as report',[kind,page]).then(r=>r.rows[0].report);
const userStats = await userActivity();
assert.equal(userStats.totalUsers,4);
assert.equal(userStats.todayLogins,1);
assert.equal(userStats.todayNewUsers,1);
assert.equal(userStats.todayActiveUsers,1);
assert.equal(userStats.sevenDayActiveUsers,2);
assert.equal(userStats.thirtyDayActiveUsers,3);
for (const [kind,total] of [['login',1],['new',1],['online',1],['today',1],['week',2],['month',3]]) {
  const detail = await userActivity(kind);
  assert.equal(detail.total,total);
  assert.equal(detail.rows.length,total);
  assert.equal((await userActivity(kind,2)).rows.length,0);
  assert.ok(detail.rows.every(row=>!('email' in row) && !('visitor_id' in row)));
}
assert.equal((await userActivity('online')).anonymous,1);
await assert.rejects(userActivity('invalid'));
await assert.rejects(userActivity('week',0));
await db.exec("set test.module = 'no'");
await assert.rejects(userActivity('online'), /User management permission required/);
await db.exec("set test.module = 'yes'; set test.users = 'no'");
await assert.rejects(userActivity(), /User management permission required/);
await db.exec("set test.users = 'yes'; set test.admin = 'no'");
await assert.rejects(userActivity('login'), /User management permission required/);
await db.exec('reset role; set role anon');
await assert.rejects(userActivity());
console.log('PASS: main-site user activity, logged-in dedupe, anonymous split, pagination, privacy and permissions');
// Four additional family sites use the same table and reporting RPC; unknown sites are rejected.
await db.exec("reset role; set test.admin = 'yes'; set test.users = 'yes'; set test.module = 'yes'");
for (const site of ['en','nav','box','number']) {
  await db.query("insert into site_page_views(path,visitor_id,site,created_at) values('/family','same-browser',$1,now()-interval '1 millisecond')",[site]);
}
await assert.rejects(db.query("insert into site_page_views(path,visitor_id,site) values('/family','same-browser','domains')"));
await db.exec('set role authenticated');
for (const site of ['en','nav','box','number']) {
  const item = await report(site,'7');
  assert.equal(item.views,1);
  assert.equal(item.visitors,1);
  assert.equal(item.sites[0].label,site);
  assert.equal(item.pages[0].path,'/family');
}
const familyReport = await report(null,'7');
assert.equal(familyReport.sites.filter(row=>['en','nav','box','number'].includes(row.label)).length,4);
await assert.rejects(report('domains'));
assert.equal((await userActivity('summary')).todayActiveUsers,1);
console.log('PASS: all eight family sites, filtered detail and main-site activity isolation');
await db.close();
