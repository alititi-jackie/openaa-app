// Full migration replay on an empty, disposable Postgres engine; no network/database credentials.
import assert from "node:assert/strict";
import { freshMigrationFiles } from "../../scripts/prepare-fresh-database.mjs";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
try {
  // Emulate only the Supabase-managed Auth and Storage prerequisites.
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema storage;
create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}',last_sign_in_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.role() returns text language sql stable as $$ select current_user::text $$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key,bucket_id text,name text);
create function storage.foldername(text) returns text[] language sql as $$ select string_to_array($1,'/') $$;
grant usage on schema auth,public to anon,authenticated;
`);
  const files = await freshMigrationFiles();
  for (const [name, sql] of files) {
    console.log("Applying isolated migration:", name);
    // PGlite has built-in gen_random_uuid; the hosted Supabase pgcrypto extension
    // is not available in this fixture. Keep it untouched in the exported files.
    try {
      await db.exec(sql.replace("create extension if not exists pgcrypto;", ""));
    } catch (error) {
      throw new Error(name + ": " + error.message, { cause: error });
    }
  }
  const result = await db.query(`select to_regclass('public.profiles') is not null as profiles,
    to_regclass('public.posts') is not null as posts,
    to_regclass('public.dmv_question_states') is not null as dmv,
    to_regprocedure('public.clear_dmv_study_state(uuid)') is not null as dmv_clear,
    (select count(*) from public.cities where is_default) = 1 as default_city`);
  assert.deepEqual(result.rows[0], { profiles: true, posts: true, dmv: true, dmv_clear: true, default_city: true });
  console.log("Fresh database: " + files.length + " migrations replayed successfully.");
} finally {
  await db.close();
}
