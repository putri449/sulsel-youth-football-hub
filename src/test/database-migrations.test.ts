import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import postgres from "postgres";
import { PostgreSqlContainer, StartedPostgreSqlContainer } from "@testcontainers/postgresql";

const migrationsDir = join(process.cwd(), "supabase", "migrations");

function supabaseBootstrap() {
  return `
    create extension if not exists pgcrypto;

    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;

    create schema auth;
    create schema storage;

    create function auth.uid() returns uuid language sql stable
    as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;

    create function auth.jwt() returns jsonb language sql stable
    as $$
      select coalesce(current_setting('request.jwt.claims', true), '{}')::jsonb
    $$;

    create function storage.foldername(text) returns text[] language sql immutable
    as $$ select string_to_array($1, '/') $$;

    create table storage.objects (
      bucket_id text not null,
      name text not null,
      primary key (bucket_id, name)
    );
  `;
}

describe("Supabase migration application", () => {
  let container: StartedPostgreSqlContainer;
  let sql: ReturnType<typeof postgres>;

  beforeAll(async () => {
    container = await new PostgreSqlContainer("postgres:17-alpine")
      .withDatabase("postgres")
      .withUsername("postgres")
      .withPassword("postgres")
      .start();

    sql = postgres(container.getConnectionUri(), { max: 1 });
    await sql.unsafe(supabaseBootstrap());

    const files = (await readdir(migrationsDir))
      .filter((file) => file.endsWith(".sql"))
      .sort();

    for (const file of files) {
      const migration = await readFile(join(migrationsDir, file), "utf8");
      await sql.begin(async (tx) => {
        await tx.unsafe(migration);
      });
    }
  }, 120_000);

  afterAll(async () => {
    await sql?.end();
    await container?.stop();
  });

  it("applies every migration and rejects unauthenticated training_overview calls", async () => {
    const functionRow = await sql<{ secure: boolean }[]>`
      select p.prosecdef as secure
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'training_overview'
    `;

    expect(functionRow).toHaveLength(1);
    expect(functionRow[0]?.secure).toBe(false);

    await expect(
      sql.unsafe("select public.training_overview()"),
    ).rejects.toThrow("Anda harus masuk terlebih dahulu");
  });

  it("enqueues only critical notification kinds for persons with an email", async () => {
    const accountId = "11111111-1111-4111-8111-111111111111";
    await sql.unsafe(`
      insert into public.persons (id, account_id, full_name, email)
      values ('22222222-2222-4222-8222-222222222222', '${accountId}', 'Wali Uji', 'wali@example.com')
    `);

    await sql.unsafe(`
      insert into public.notifications (recipient_account_id, kind, title, body, link)
      values ('${accountId}', 'safeguarding', 'Laporan baru', 'Pesan aman.', '/platform')
    `);

    const critical = await sql<{ recipient_email: string; subject: string }[]>`
      select recipient_email, subject
      from public.notification_email_outbox
    `;
    expect(critical).toEqual([
      { recipient_email: "wali@example.com", subject: "Laporan baru" },
    ]);

    await sql.unsafe(`
      insert into public.notifications (recipient_account_id, kind, title, body, link)
      values ('${accountId}', 'latihan', 'Jadwal latihan', 'Pesan rutin.', '/latihan')
    `);

    const count = await sql<{ count: number }[]>`
      select count(*)::int as count from public.notification_email_outbox
    `;
    expect(count[0]?.count).toBe(1);

    const deliveryColumns = await sql<{ column_name: string }[]>`
      select column_name
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'notification_email_outbox'
        and column_name in ('delivery_status', 'delivery_updated_at')
    `;
    expect(deliveryColumns.map((column) => column.column_name).sort()).toEqual([
      "delivery_status",
      "delivery_updated_at",
    ]);
  });

  it("completes adult registration and rejects underage registration", async () => {
    const accountId = "33333333-3333-4333-8333-333333333333";
    await sql.unsafe(`
      select set_config('request.jwt.claim.sub', '${accountId}', false);
      select set_config('request.jwt.claims', '{"email":"adult@example.com","email_verified":true}', false);
    `);

    await sql.unsafe(`
      select public.complete_registration(
        'Wali Dewasa Uji', '1995-06-15', '081234567890', 'Kota Makassar',
        '2026-12', '2026-12'
      )
    `);

    const completed = await sql<{ registration_status: string; onboarding_completed_at: string }[]>`
      select registration_status, onboarding_completed_at::text
      from public.persons
      where account_id = ${accountId}
    `;
    expect(completed[0]?.registration_status).toBe("active");
    expect(completed[0]?.onboarding_completed_at).toBeTruthy();

    const minorAccountId = "44444444-4444-4444-8444-444444444444";
    await sql.unsafe(`
      select set_config('request.jwt.claim.sub', '${minorAccountId}', false);
      select set_config('request.jwt.claims', '{"email":"minor@example.com","email_verified":true}', false);
    `);

    await expect(
      sql.unsafe(`
        select public.complete_registration(
          'Anak Uji', '2012-06-15', null, 'Kota Makassar',
          '2026-12', '2026-12'
        )
      `),
    ).rejects.toThrow("berusia 18 tahun ke atas");
  });
});
