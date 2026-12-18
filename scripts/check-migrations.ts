import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const drizzleDir = join(root, "drizzle", "migrations");
const supabaseDir = join(root, "supabase", "migrations");

function suffix(file: string) {
  return file.replace(/^\d+_/, "").replace(/\.sql$/, "");
}

async function sqlFiles(dir: string) {
  return (await readdir(dir)).filter((file) => file.endsWith(".sql")).sort();
}

const drizzleFiles = await sqlFiles(drizzleDir);
const supabaseFiles = await sqlFiles(supabaseDir);
const supabaseBySuffix = new Map<string, string>();

for (const file of supabaseFiles) {
  const key = suffix(file);
  if (supabaseBySuffix.has(key)) {
    throw new Error(`Duplicate Supabase migration mirror: ${key}`);
  }
  supabaseBySuffix.set(key, file);
}

let mismatches = 0;
for (const drizzleFile of drizzleFiles) {
  const key = suffix(drizzleFile);
  const supabaseFile = supabaseBySuffix.get(key);
  if (!supabaseFile) {
    console.error(`Missing Supabase mirror for drizzle/migrations/${drizzleFile}`);
    mismatches++;
    continue;
  }

  const [drizzleSql, supabaseSql] = await Promise.all([
    readFile(join(drizzleDir, drizzleFile), "utf8"),
    readFile(join(supabaseDir, supabaseFile), "utf8"),
  ]);
  if (drizzleSql !== supabaseSql) {
    console.error(`SQL differs: ${drizzleFile} != ${supabaseFile}`);
    mismatches++;
  }
}

if (mismatches) {
  process.exit(1);
}

console.log(`Migration mirrors verified: ${drizzleFiles.length} Drizzle / ${drizzleFiles.length} Supabase`);
