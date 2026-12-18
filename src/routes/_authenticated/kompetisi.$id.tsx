import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { competitionQuery, pageHead, type MatchSummary } from "@/lib/sfe-data";
import { supabase } from "@/integrations/supabase/client";
import { queryOptions } from "@tanstack/react-query";
import { unwrap, fmtDate, rpc } from "@/lib/sfe";
import {
  Panel,
  PageHeader,
  StatusPill,
  Pill,
  Empty,
  ReasonDialog,
  useAct,
} from "@/components/sfe/ui";
import { RpcForm, ActionButton } from "@/components/sfe/forms";
import { MatchCards, money } from "@/components/sfe/module-common";
import { Button } from "@/components/ui/button";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";

function KnockoutBracket({ matches }: { matches: MatchSummary[] }) {
  if (!matches.length) return <Empty title="Belum ada pertandingan gugur" />;

  const rounds = [...new Set(matches.map((match) => match.round_label))];
  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid min-w-max grid-flow-col auto-cols-[16rem] gap-4">
        {rounds.map((round) => (
          <section key={round} className="space-y-3">
            <h3 className="text-sm font-bold">{round}</h3>
            {matches
              .filter((match) => match.round_label === round)
              .map((match) => (
                <Link
                  key={match.id}
                  to="/pertandingan/$id"
                  params={{ id: match.id }}
                  className="block border-l-2 border-primary/40 border-y border-r p-3"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <StatusPill status={match.status} />
                    <span className="text-xs text-muted-foreground">
                      {match.venue_name ?? "Venue belum ditentukan"}
                    </span>
                  </div>
                  <div className="grid grid-cols-[1fr_auto] gap-x-3 text-sm">
                    <span className="font-semibold">{match.home_name}</span>
                    <span className="font-bold tabular-nums">{match.home_score}</span>
                    <span className="font-semibold">{match.away_name}</span>
                    <span className="font-bold tabular-nums">{match.away_score}</span>
                  </div>
                </Link>
              ))}
          </section>
        ))}
      </div>
    </div>
  );
}
const agesQuery = queryOptions({
  queryKey: ["age-groups"],
  queryFn: () => unwrap(supabase.from("age_groups").select("id,code").order("sort_order")),
});
export const Route = createFileRoute("/_authenticated/kompetisi/$id")({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(competitionQuery(params.id)),
      context.queryClient.ensureQueryData(agesQuery),
    ]);
  },
  head: () => pageHead("Kompetisi & pendaftaran"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Competition,
});
function Competition() {
  const { id } = Route.useParams();
  const { data: d } = useSuspenseQuery(competitionQuery(id));
  const { data: ages } = useSuspenseQuery(agesQuery);
  const c = d.competition;
  const act = useAct();
  const transitions: Record<string, [string, string][]> = {
    draft: [["published", "Publikasikan event"]],
    published: [["registration_open", "Buka pendaftaran"]],
    registration_open: [["registration_closed", "Tutup pendaftaran"]],
    registration_closed: [
      ["ongoing", "Mulai event"],
      ["registration_open", "Buka kembali pendaftaran"],
    ],
    ongoing: [["completed", "Selesaikan event"]],
  };
  return (
    <div className="space-y-5">
      <Link
        to="/modul/$slug"
        params={{ slug: "kompetisi" }}
        className="text-sm font-semibold text-primary"
      >
        ← Kompetisi & event
      </Link>
      <PageHeader
        title={c.name}
        subtitle={`${c.org_name} · ${c.regency} · ${fmtDate(c.start_date)} – ${fmtDate(c.end_date)}`}
        action={<StatusPill status={c.status} />}
      />
      <Panel title="Informasi & regulasi">
        <p>{c.description || "Belum ada deskripsi."}</p>
        <p className="mt-3 whitespace-pre-wrap text-sm">
          {c.regulation_text || "Regulasi belum diisi."}
        </p>
        <p className="mt-3 text-xs text-muted-foreground">
          Versi {c.regulation_version} · Poin menang {c.points_win}, seri {c.points_draw}. Urutan
          liga: poin, selisih gol, gol memasukkan; nilai sama memerlukan keputusan penyelenggara.
          Jadwal memeriksa jeda tim 2 jam dan venue 90 menit.
        </p>
      </Panel>
      {d.can_manage && c.status === "draft" && (
        <Panel title="Lengkapi event sebelum publikasi">
          <RpcForm
            fn="update_competition"
            fixed={{ _id: id }}
            label="Simpan event & regulasi"
            fields={[
              { name: "_name", label: "Nama event", value: c.name, required: true },
              { name: "_regency", label: "Kabupaten/Kota", value: c.regency, required: true },
              { name: "_location", label: "Lokasi", value: c.location },
              {
                name: "_start_date",
                label: "Tanggal mulai",
                type: "date",
                value: c.start_date,
                required: true,
              },
              {
                name: "_end_date",
                label: "Tanggal selesai",
                type: "date",
                value: c.end_date,
                required: true,
              },
              { name: "_description", label: "Deskripsi", type: "textarea", value: c.description },
              {
                name: "_regulation",
                label: "Regulasi & ketentuan kategori",
                type: "textarea",
                value: c.regulation_text,
                required: true,
              },
              {
                name: "_points_win",
                label: "Poin menang",
                type: "number",
                value: c.points_win,
                min: 0,
                max: 10,
                required: true,
              },
              {
                name: "_points_draw",
                label: "Poin seri",
                type: "number",
                value: c.points_draw,
                min: 0,
                max: 10,
                required: true,
              },
              {
                name: "_confirmed",
                type: "boolean",
                label: "Pengesahan aturan oleh penyelenggara",
                options: {
                  false: "Belum disahkan",
                  true: "Disahkan; cutoff, poin, dan jeda jadwal sesuai regulasi",
                },
                value: String(c.rules_confirmed),
              },
            ]}
          />
        </Panel>
      )}
      {d.can_manage && !["completed", "cancelled"].includes(c.status) && (
        <Panel title="Operasikan event">
          <div className="flex flex-wrap gap-2">
            {(transitions[c.status] ?? []).map(([status, label]) => (
              <ActionButton
                key={status}
                fn="set_competition_status"
                args={{ _id: id, _status: status }}
                label={label}
              />
            ))}
            <ReasonDialog
              trigger={
                <Button variant="outline" size="sm">
                  Batalkan event
                </Button>
              }
              title="Batalkan event"
              description="Pertandingan terkait harus dibatalkan atau selesai terlebih dahulu."
              onConfirm={() =>
                act.run(
                  () => rpc("set_competition_status", { _id: id, _status: "cancelled" }),
                  "Event dibatalkan.",
                )
              }
            />
          </div>
        </Panel>
      )}
      <Panel title="Kategori usia">
        <div className="space-y-3">
          {d.categories.map((cat) => (
            <div key={cat.id} className="rounded-xl border p-4">
              <div className="flex flex-wrap gap-2 justify-between">
                <h3 className="font-bold">
                  {cat.age_group} · {cat.format === "liga" ? "Liga" : "Gugur"}
                </h3>
                <Pill>
                  {cat.approved}/{cat.max_teams} tim
                </Pill>
              </div>
              <p className="mt-2 text-sm">
                Usia maksimal {cat.max_age} pada {fmtDate(cat.cutoff_date)} · Minimal{" "}
                {cat.min_players} pemain · Biaya {money(cat.fee_amount)}
              </p>
              {d.can_manage && c.status === "draft" && (
                <div className="mt-2">
                  <ActionButton
                    fn="remove_competition_category"
                    args={{ _id: cat.id }}
                    label="Hapus kategori"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
        {!d.categories.length && <Empty title="Belum ada kategori" />}
        {d.can_manage && c.status === "draft" && (
          <div className="mt-5">
            <RpcForm
              fn="add_competition_category"
              fixed={{ _competition: id }}
              label="Tambahkan kategori"
              fields={[
                {
                  name: "_age_group",
                  label: "Kelompok usia",
                  options: Object.fromEntries(ages.map((a) => [a.id, a.code])),
                  required: true,
                },
                {
                  name: "_cutoff",
                  label: "Tanggal batas perhitungan usia",
                  type: "date",
                  required: true,
                  hint: "Usia dihitung tepat pada tanggal ini, bukan hanya dari label Uxx.",
                },
                { name: "_format", label: "Format", options: { liga: "Liga", gugur: "Gugur" } },
                {
                  name: "_max_teams",
                  label: "Kuota tim",
                  type: "number",
                  min: 2,
                  max: 64,
                  value: 8,
                  required: true,
                },
                {
                  name: "_min_players",
                  label: "Minimal pemain",
                  type: "number",
                  min: 1,
                  max: 30,
                  value: 7,
                  required: true,
                },
                {
                  name: "_fee",
                  label: "Biaya pendaftaran (Rp)",
                  type: "number",
                  min: 0,
                  max: 100000000,
                  value: 0,
                  required: true,
                },
              ]}
            />
          </div>
        )}
      </Panel>
      {c.status === "registration_open" && (
        <Panel
          title="Daftarkan tim Anda"
          description="Roster disalin saat pengajuan. Persetujuan kompetisi, wali terverifikasi, serta batas usia diperiksa."
        >
          {d.my_teams.length && d.categories.length ? (
            <RpcForm
              fn="register_team"
              label="Kirim pendaftaran tim"
              fields={[
                {
                  name: "_category",
                  label: "Kategori event",
                  options: Object.fromEntries(
                    d.categories.map((cat) => [
                      cat.id,
                      `${cat.age_group} · ${money(cat.fee_amount)}`,
                    ]),
                  ),
                  required: true,
                },
                {
                  name: "_team",
                  label: "Tim Anda",
                  options: Object.fromEntries(
                    d.my_teams.map((t) => [
                      t.team_id,
                      `${t.org_name} · ${t.team_name} (${t.age_group})`,
                    ]),
                  ),
                  required: true,
                },
              ]}
            />
          ) : (
            <Empty title="Tidak ada tim yang dapat didaftarkan">
              Pengurus organisasi terverifikasi dapat mendaftarkan tim aktif.
            </Empty>
          )}
        </Panel>
      )}
      <Panel title={d.can_manage ? "Antrean pendaftaran" : "Pendaftaran tim Anda"}>
        {d.registrations.length ? (
          d.registrations.map((r) => (
            <div key={r.id} className="border-b py-4 space-y-3">
              <div className="flex gap-2 flex-wrap justify-between">
                <h3 className="font-bold">
                  {r.team_name} · {r.age_group}
                </h3>
                <StatusPill status={r.status} />
              </div>
              <p className="text-sm">
                {r.org_name} · {r.roster.length} pemain ·{" "}
                {r.eligibility_ok ? "Lolos pemeriksaan awal" : "Perlu perbaikan kelayakan"}
              </p>
              {r.decision_note && <p className="text-sm">Catatan: {r.decision_note}</p>}
              <details>
                <summary className="cursor-pointer text-sm font-semibold text-primary">
                  Roster & hasil pemeriksaan
                </summary>
                <ul className="mt-2 space-y-2">
                  {r.roster.map((p, i) => (
                    <li key={i} className="text-sm rounded-lg bg-muted/40 p-3">
                      #{p.jersey_number ?? "—"} ·{" "}
                      {p.full_name ?? "Identitas disembunyikan; persetujuan tidak aktif"}
                      <br />
                      <span className="text-xs text-muted-foreground">
                        Usia: {p.age_ok ? "sesuai" : "tidak sesuai"} · Wali:{" "}
                        {p.guardian_ok ? "terverifikasi" : "belum aktif"} · Persetujuan:{" "}
                        {p.consent_ok ? "aktif" : "belum aktif"}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
              {r.mine && ["submitted", "needs_correction"].includes(r.status) && (
                <ActionButton
                  fn="refresh_registration"
                  args={{ _id: r.id }}
                  label="Perbarui snapshot roster"
                />
              )}
              {r.mine && ["submitted", "needs_correction", "approved"].includes(r.status) && (
                <ReasonDialog
                  trigger={
                    <Button size="sm" variant="outline">
                      Tarik pendaftaran
                    </Button>
                  }
                  title="Tarik pendaftaran"
                  required
                  onConfirm={(reason) =>
                    act.run(
                      () => rpc("withdraw_registration", { _id: r.id, _reason: reason }),
                      "Pendaftaran ditarik.",
                    )
                  }
                />
              )}
              {d.can_manage && ["submitted", "needs_correction"].includes(r.status) && (
                <RpcForm
                  fn="review_registration"
                  fixed={{ _id: r.id }}
                  label="Simpan keputusan pendaftaran"
                  fields={[
                    {
                      name: "_action",
                      label: "Keputusan",
                      options: {
                        approve: "Setujui",
                        needs_correction: "Minta perbaikan",
                        reject: "Tolak",
                      },
                    },
                    { name: "_note", label: "Catatan pemeriksaan", type: "textarea" },
                  ]}
                />
              )}
            </div>
          ))
        ) : (
          <Empty title="Belum ada pendaftaran" />
        )}
      </Panel>
      <Panel title="Peserta disetujui">
        <div className="flex flex-wrap gap-2">
          {d.teams.map((t) => (
            <Pill key={t.registration_id}>{t.team_name}</Pill>
          ))}
        </div>
        {!d.teams.length && <Empty title="Belum ada peserta disetujui" />}
      </Panel>
      {d.can_manage && (
        <Panel title="Venue">
          <div className="mb-4 flex flex-wrap gap-2">
            {d.venues.map((v) => (
              <Pill key={v.id}>{v.name}</Pill>
            ))}
          </div>
          <RpcForm
            fn="create_venue"
            fixed={{ _org: c.organization_id }}
            label="Tambah venue"
            fields={[
              { name: "_name", label: "Nama venue", required: true },
              { name: "_address", label: "Alamat" },
              { name: "_regency", label: "Kabupaten/Kota", value: c.regency },
            ]}
          />
        </Panel>
      )}
      {d.can_manage && ["registration_closed", "ongoing"].includes(c.status) && (
        <Panel
          title="Susun pertandingan"
          description="Tim harus disetujui pada kategori yang sama. Benturan waktu tim dan venue diperiksa saat menyimpan."
        >
          {d.teams.length >= 2 ? (
            <RpcForm
              fn="create_match"
              label="Jadwalkan pertandingan"
              fields={[
                {
                  name: "_category",
                  label: "Kategori pertandingan",
                  options: Object.fromEntries(d.categories.map((cat) => [cat.id, cat.age_group])),
                },
                {
                  name: "_home",
                  label: "Tim tuan rumah",
                  options: Object.fromEntries(d.teams.map((t) => [t.registration_id, t.team_name])),
                },
                {
                  name: "_away",
                  label: "Tim tamu",
                  options: Object.fromEntries(d.teams.map((t) => [t.registration_id, t.team_name])),
                },
                {
                  name: "_venue",
                  type: "uuid",
                  label: "Venue",
                  options: {
                    "": "Belum dipilih",
                    ...Object.fromEntries(d.venues.map((v) => [v.id, v.name])),
                  },
                },
                {
                  name: "_scheduled_at",
                  label: "Waktu pertandingan (WITA)",
                  type: "datetime-local",
                  required: true,
                },
                { name: "_round", label: "Babak / pekan", value: "Pekan 1", required: true },
              ]}
            />
          ) : (
            <Empty title="Minimal dua peserta disetujui diperlukan" />
          )}
        </Panel>
      )}
      <Panel title="Jadwal & hasil">
        <MatchCards matches={d.matches} />
      </Panel>
      {d.categories.map((cat) => (
        <Panel
          key={cat.id}
          title={
            cat.format === "liga"
              ? `Klasemen ${cat.age_group}`
              : `Bagan pertandingan ${cat.age_group}`
          }
          description="Hanya skor disahkan dihitung. Ini klasemen tim, bukan peringkat anak."
        >
          {cat.format === "liga" ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr>
                    {["Tim", "Main", "M", "S", "K", "Gol", "H2H", "KY", "KM", "Poin"].map((h) => (
                      <th key={h} className="p-2">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.standings
                    .filter((s) => s.category_id === cat.id)
                    .map((s) => (
                      <tr key={s.registration_id} className="border-t">
                        <td className="p-2 font-semibold">{s.team_name}</td>
                        <td>{s.played}</td>
                        <td>{s.win}</td>
                        <td>{s.draw}</td>
                        <td>{s.loss}</td>
                        <td>
                          {s.gf}:{s.ga}
                        </td>
                        <td>{s.h2h_pts}</td>
                        <td>{s.yellow_cards}</td>
                        <td>{s.red_cards}</td>
                        <td className="font-bold">{s.pts}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <KnockoutBracket matches={d.matches.filter((m) => m.category_id === cat.id)} />
          )}
        </Panel>
      ))}
    </div>
  );
}
