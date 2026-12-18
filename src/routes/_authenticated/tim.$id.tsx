import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { teamQuery, pageHead } from "@/lib/sfe-data";
import { rpc, ROLE_NAMES } from "@/lib/sfe";
import { PageHeader, Panel, Empty, StatusPill, ReasonDialog, useAct } from "@/components/sfe/ui";
import { RpcForm, ActionButton } from "@/components/sfe/forms";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/_authenticated/tim/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(teamQuery(params.id)),
  head: () => pageHead("Tim & roster"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Team,
});
function Team() {
  const { id } = Route.useParams();
  const { data: d } = useSuspenseQuery(teamQuery(id));
  const act = useAct();
  const active = d.team.status === "active";
  return (
    <div className="space-y-5">
      <Link
        to="/organisasi/$id"
        params={{ id: d.team.organization_id }}
        className="text-sm font-semibold text-primary"
      >
        ← {d.team.org_name}
      </Link>
      <PageHeader
        title={d.team.name}
        subtitle={`${d.team.age_group} · Musim ${d.team.season_year}`}
        action={<StatusPill status={d.team.status} />}
      />
      <div className="no-print">
        <Button variant="outline" onClick={() => window.print()}>
          Cetak susunan pemain
        </Button>
        <p className="mt-2 text-xs text-muted-foreground">
          Salinan roster internal, bukan DSP resmi atau QR verifikasi pertandingan. Jaga kerahasiaan
          data pemain.
        </p>
      </div>
      <div className="print-only">
        <h1>Susunan pemain · {d.team.name}</h1>
        <p>
          {d.team.org_name} · {d.team.age_group} · Musim {d.team.season_year}
        </p>
        <p>Salinan internal SFE · Bukan dokumen pengesahan pertandingan</p>
      </div>
      <Panel
        className="print-roster"
        title="Roster aktif"
        description="Hanya data minimum pemain untuk admin organisasi dan staf tim yang ditugaskan."
      >
        {d.roster.length ? (
          d.roster.map((p) => (
            <div
              key={p.roster_id}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b py-4"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-primary/10 font-bold text-primary">
                {p.jersey_number ?? "—"}
              </span>
              <div className="min-w-0">
                <h3 className="font-bold">{p.full_name}</h3>
                <p className="text-xs text-muted-foreground">
                  {p.football_id} · Lahir {p.birth_year} · {p.position ?? "Posisi belum diisi"}
                </p>
              </div>
              {d.can_manage ? (
                <ReasonDialog
                  trigger={
                    <Button variant="outline" size="sm">
                      Keluarkan
                    </Button>
                  }
                  title="Keluarkan pemain dari roster"
                  required
                  onConfirm={(reason) =>
                    act.run(
                      () => rpc("remove_from_roster", { _id: p.roster_id, _reason: reason }),
                      "Roster diperbarui.",
                    )
                  }
                />
              ) : null}
            </div>
          ))
        ) : (
          <Empty title="Roster masih kosong">
            Tambahkan pemain berafiliasi aktif dengan wali terverifikasi dan persetujuan aktif.
          </Empty>
        )}
      </Panel>
      {d.can_manage && active ? (
        <Panel
          title="Tambah pemain ke roster"
          description={`Batas kelompok usia ${d.team.age_group} diperiksa terhadap tahun musim. Hubungan wali dan persetujuan wajib aktif.`}
        >
          {d.eligible_players.length ? (
            <>
              <RpcForm
                fn="add_to_roster"
                fixed={{ _team: id }}
                label="Tambahkan ke roster"
                fields={[
                  {
                    name: "_player",
                    label: "Pemain berafiliasi aktif",
                    options: Object.fromEntries(
                      d.eligible_players.map((p) => [
                        p.player_person_id,
                        `${p.full_name} · ${p.guardian_verified ? "wali terverifikasi" : "wali belum terverifikasi"}`,
                      ]),
                    ),
                  },
                  {
                    name: "_jersey",
                    label: "Nomor punggung (opsional)",
                    type: "number",
                    min: 1,
                    max: 99,
                  },
                ]}
              />
              <p className="mt-3 text-xs text-muted-foreground">
                Pemeriksaan akhir dilakukan saat menyimpan. Nomor punggung aktif tidak boleh sama.
              </p>
            </>
          ) : (
            <Empty title="Tidak ada pemain yang dapat ditambahkan">
              Terima pengajuan afiliasi di halaman organisasi terlebih dahulu.
            </Empty>
          )}
        </Panel>
      ) : null}
      <Panel title="Pelatih & staf tim">
        {d.staff.map((s) => (
          <div key={s.assignment_id} className="flex flex-wrap justify-between gap-2 border-b py-3">
            <div>
              <p className="font-bold">{s.full_name}</p>
              <p className="text-xs text-muted-foreground">{ROLE_NAMES[s.role]}</p>
            </div>
            {d.can_manage ? (
              <ActionButton
                fn="end_staff_assignment"
                args={{ _id: s.assignment_id }}
                label="Akhiri tugas"
              />
            ) : null}
          </div>
        ))}
        {!d.staff.length ? <Empty title="Belum ada penugasan staf" /> : null}
        {d.can_manage && active
          ? d.available_staff.map((s) => (
              <div
                key={`${s.person_id}-${s.role}`}
                className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"
              >
                <span className="text-sm">
                  {s.full_name} · {ROLE_NAMES[s.role]}
                </span>
                <ActionButton
                  fn="assign_staff"
                  args={{ _team: id, _person: s.person_id, _role: s.role }}
                  label="Tugaskan ke tim"
                />
              </div>
            ))
          : null}
      </Panel>
      {d.can_manage && active ? (
        <Panel
          title="Arsip tim"
          description="Mengarsipkan tim akan mengakhiri roster dan semua penugasan aktif."
        >
          <ReasonDialog
            trigger={<Button variant="destructive">Arsipkan tim</Button>}
            title="Arsipkan tim?"
            description="Riwayat tetap disimpan. Tim tidak menerima pemain baru."
            onConfirm={() => act.run(() => rpc("archive_team", { _team: id }), "Tim diarsipkan.")}
          />
        </Panel>
      ) : null}
    </div>
  );
}
