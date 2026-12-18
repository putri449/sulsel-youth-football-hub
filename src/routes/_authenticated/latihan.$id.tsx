import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { trainingDetailQuery, pageHead } from "@/lib/sfe-data";
import { fmtDateTime } from "@/lib/sfe";
import { PageHeader, Panel, StatusPill, Empty } from "@/components/sfe/ui";
import { RpcForm, ActionButton } from "@/components/sfe/forms";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";
export const Route = createFileRoute("/_authenticated/latihan/$id")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(trainingDetailQuery(params.id)),
  head: () => pageHead("Latihan & presensi"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Training,
});
function Training() {
  const { id } = Route.useParams();
  const { data: d } = useSuspenseQuery(trainingDetailQuery(id));
  const s = d.session;
  return (
    <div className="space-y-5">
      <Link
        to="/modul/$slug"
        params={{ slug: "latihan" }}
        className="text-sm font-semibold text-primary"
      >
        ← Latihan & presensi
      </Link>
      <PageHeader
        title={s.title}
        subtitle={`${s.team_name} · ${fmtDateTime(s.scheduled_at)} WITA · ${s.location ?? "Lokasi belum diisi"}`}
        action={<StatusPill status={s.status} />}
      />
      <Panel title="Fokus pembelajaran">
        <p>{s.focus ?? "Belum diisi."}</p>
        {s.notes && <p className="mt-2 text-sm">{s.notes}</p>}
      </Panel>
      <Panel
        title="Presensi roster aktif"
        description="Pencatatan memerlukan persetujuan perkembangan dari wali."
      >
        {d.roster.map((p) => (
          <div key={p.player_person_id} className="border-b py-4">
            <div className="flex flex-wrap gap-2 justify-between">
              <h3 className="font-semibold">
                #{p.jersey_number ?? "—"} {p.full_name}
              </h3>
              <StatusPill status={p.attendance ?? "not_requested"} />
            </div>
            {!p.consent ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Persetujuan perkembangan belum aktif.
              </p>
            ) : (
              s.status !== "cancelled" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {Object.entries({
                    hadir: "Hadir",
                    izin: "Izin",
                    sakit: "Sakit",
                    alpa: "Alpa",
                  }).map(([status, label]) => (
                    <ActionButton
                      key={status}
                      fn="set_attendance"
                      args={{ _session: id, _player: p.player_person_id, _status: status }}
                      label={label}
                      variant={p.attendance === status ? "default" : "outline"}
                    />
                  ))}
                </div>
              )
            )}
          </div>
        ))}
        {!d.roster.length && <Empty title="Roster aktif masih kosong" />}
      </Panel>
      {s.status !== "cancelled" && (
        <Panel title="Tutup sesi">
          <RpcForm
            fn="close_training_session"
            fixed={{ _id: id }}
            label="Simpan hasil sesi"
            fields={[
              {
                name: "_action",
                label: "Tindakan",
                options: { done: "Selesaikan sesi", cancel: "Batalkan sesi" },
              },
              { name: "_notes", label: "Catatan / alasan pembatalan", type: "textarea" },
            ]}
          />
        </Panel>
      )}
    </div>
  );
}
