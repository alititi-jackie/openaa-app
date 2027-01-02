import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
try {
  await db.exec(`create role anon; create role authenticated;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;`);
  for (const name of ["202612050001_dmv_study_tables.sql", "202612050002_dmv_user_preferences.sql", "202612050003_dmv_preferences_cleared_at.sql", "202612050004_dmv_share_show_name.sql", "202701010003_dmv_atomic_state.sql"]) {
    await db.exec(await readFile(new URL("../../supabase/migrations/" + name, import.meta.url), "utf8"));
  }
  const a = "11111111-1111-4111-8111-111111111111", b = "22222222-2222-4222-8222-222222222222";
  await db.query("insert into auth.users values ($1), ($2)", [a,b]);
  await db.exec("grant select,insert,update,delete on all tables in schema public to authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [a]);
  await db.exec("set role authenticated");
  const row = {questionKey:"1",isWrong:true,isFavorite:true,correctStreak:0,timesAnswered:1,timesCorrect:0};
  const save = (owner, rows=[row], progress={test:true}, cleared=null) => db.query(
    "select public.save_dmv_study_state($1,$2::jsonb,$3::jsonb,'en',true,$4::timestamptz)", [owner, JSON.stringify(rows), JSON.stringify(progress), cleared]);
  const count = async (table) => Number((await db.query("select count(*)::int as n from public." + table)).rows[0].n);
  await save(a);
  assert.equal(await count("dmv_question_states"),1);
  assert.equal(await count("dmv_practice_progress"),1);
  await assert.rejects(save(b), e => e.code === "42501");
  await assert.rejects(save(a,[{...row, questionKey:"2",correctStreak:-1}]), e => e.code === "22023");
  await db.exec("reset role");
  await db.exec("alter table public.dmv_practice_progress add constraint fail_test check (not (snapshot ? 'fail'))");
  await db.exec("set role authenticated");
  await assert.rejects(save(a,[{...row,questionKey:"2"}],{fail:true}), e=>e.code==="23514");
  assert.equal(await count("dmv_question_states"),1);
  const timestamp = (await db.query("select public.clear_dmv_study_state($1)::text as ts",[a])).rows[0].ts;
  assert.equal(await count("dmv_question_states"),0);
  assert.equal(await count("dmv_practice_progress"),0);
  assert.deepEqual((await db.query("select lang,share_show_name from public.dmv_user_preferences")).rows,[{lang:"en",share_show_name:true}]);
  await assert.rejects(save(a), e=>e.code==="40001");
  await save(a,[row],{test:true},timestamp);
  assert.equal(await count("dmv_question_states"),1);
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [b]);
  await db.exec("set role authenticated");
  assert.equal(await count("dmv_question_states"),0);
  await assert.rejects(db.query("select public.clear_dmv_study_state($1)",[a]),e=>e.code==="42501");
  await db.exec("reset role; set role anon");
  await assert.rejects(db.query("select public.clear_dmv_study_state($1)",[a]),e=>e.code==="42501");
  console.log("DMV state: atomic rollback, clear generation, ownership, preferences and anonymous restrictions passed");
} finally { await db.close(); }
