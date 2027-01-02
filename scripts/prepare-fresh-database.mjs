import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const source = fileURLToPath(new URL("../supabase/migrations/", import.meta.url));

// The immutable historical baseline has forward foreign keys. Move only
// complete table declarations ahead of the first function; keep all other SQL.
export function orderBaseline(sql) {
  const declarations = [...sql.matchAll(/create table public\.(\w+) \([\s\S]*?\n\);/g)];
  const pending = new Map(declarations.map(m => [m[1], m[0]]));
  if (!pending.size || pending.size !== declarations.length) throw new Error("Unexpected baseline table declarations");
  for (const declaration of pending.values()) sql = sql.replace(declaration, "");
  const ordered = [];
  while (pending.size) {
    const ready = [...pending].find(([name, body]) =>
      [...body.matchAll(/references public\.(\w+)/g)].every(m => m[1] === name || !pending.has(m[1])));
    if (!ready) throw new Error("Baseline table dependency cycle: " + [...pending.keys()].join(", "));
    ordered.push(ready[1]);
    pending.delete(ready[0]);
  }
  const marker = "create or replace function public.set_updated_at()";
  if (!sql.includes(marker)) throw new Error("Unknown baseline layout");
  return sql.replace(marker, ordered.join("\n") + "\n" + marker);
}

export async function freshMigrationFiles() {
  const names = (await readdir(source)).filter(name => /^\d+_.+\.sql$/.test(name)).sort();
  if (names[0] !== "001_baseline_schema.sql") throw new Error("Missing baseline");
  const files = [];
  for (const name of names) {
    const content = await readFile(resolve(source, name), "utf8");
    files.push([name, name === names[0] ? orderBaseline(content) : content]);
  }
  return files;
}

// Output only to a NEW directory. This script never connects to any database.
async function main() {
  const [flag, output] = process.argv.slice(2);
  if (flag !== "--isolated-output" || !output || process.argv.length !== 4) {
    throw new Error("Usage: node scripts/prepare-fresh-database.mjs --isolated-output /path/to/new-directory");
  }
  const files = await freshMigrationFiles();
  const target = resolve(output);
  await mkdir(target); // EEXIST deliberately refuses to overwrite an existing folder.
  for (const [name, content] of files) await writeFile(resolve(target, name), content, { flag: "wx" });
  console.log("Prepared " + files.length + " migrations for an EMPTY isolated database only. Historical seeds include demo/imported content. Never replay on production.");
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) await main();
