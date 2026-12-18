import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { matchQuery, pageHead } from "@/lib/sfe-data";
import { fmtDateTime, rpc } from "@/lib/sfe";
import { Panel, PageHeader, StatusPill, Empty, ReasonDialog, useAct } from "@/components/sfe/ui";
import { RpcForm, ActionButton } from "@/components/sfe/forms";
import { Button } from "@/components/ui/button";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";
export const Route = createFileRoute("/_authenticated/pertandingan/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(matchQuery(params.id)),
  head: () => pageHead("Pertandingan"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Match,
});
function Match() {
  const { id } = Route.useParams();
  const { data: d } = useSuspenseQuery(matchQuery(id));
  const m = d.match;
  const act = useAct();
  const myOfficial = d.officials.some((o) => o.mine && o.status === "accepted");
  return (
    <div className="space-y-5">
      <Link
        to="/kompetisi/$id"
        params={{ id: m.competition_id }}
        className="text-sm font-semibold text-primary"
      >
        ← {m.competition}
      </Link>
      <PageHeader
        title={`${m.home_name} vs ${m.away_name}`}
        subtitle={`${m.age_group} · ${m.round_label} · ${fmtDateTime(m.scheduled_at)} WITA · ${m.venue_name ?? "Venue belum dipilih"}`}
        action={<StatusPill status={m.status} />}
      />
      <section className="rounded-2xl bg-pitch text-primary-foreground p-6 text-center">
        <p className="text-sm">{m.competition}</p>
        <div className="my-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          <p className="font-bold">{m.home_name}</p>
          <p className="text-4xl font-black">
            {m.home_score} : {m.away_score}
          </p>
          <p className="font-bold">{m.away_name}</p>
        </div>
        <p className="text-xs">
          {m.status === "validated"
            ? "Hasil disahkan oleh penyelenggara"
            : "Skor belum menjadi hasil resmi"}
        </p>
      </section>
      {m.change_note && (
        <Panel title="Perubahan terakhir">
          <p className="text-sm">{m.change_note}</p>
        </Panel>
      )}
      {d.can_record && (
        <Panel title="Operasikan pertandingan">
          <div className="flex flex-wrap gap-2">
            {m.status === "scheduled" && (
              <ActionButton
                fn="set_match_status"
                args={{ _id: id, _action: "start", _reason: "" }}
                label="Mulai pertandingan"
              />
            )}
            {m.status === "live" && (
              <ActionButton
                fn="set_match_status"
                args={{ _id: id, _action: "finish", _reason: "" }}
                label="Selesaikan pertandingan"
              />
            )}
            {d.can_manage && m.status === "finished" && (
              <ActionButton
                fn="validate_match_result"
                args={{ _id: id }}
                label="Sahkan hasil"
                disabled={d.report_status !== "approved"}
              />
            )}
          </div>
          {d.can_manage && m.status === "finished" && d.report_status !== "approved" && (
            <p className="mt-2 text-sm text-muted-foreground">
              Tinjau dan setujui laporan sebelum mengesahkan hasil.
            </p>
          )}
        </Panel>
      )}
      <Panel title="Kejadian pertandingan">
        <div className="space-y-3">
          {d.events.map((e) => (
            <div key={e.id} className="border-b pb-3">
              <div className="flex flex-wrap justify-between gap-2">
                <p className={e.voided ? "line-through text-muted-foreground" : "font-semibold"}>
                  {e.minute ?? "—"}′ · {e.side === "home" ? m.home_name : m.away_name} ·{" "}
                  {e.kind.replaceAll("_", " ")} {e.jersey_number ? `#${e.jersey_number}` : ""}
                </p>
                {d.can_record && !e.voided && ["live", "finished"].includes(m.status) && (
                  <ReasonDialog
                    trigger={
                      <Button size="sm" variant="outline">
                        Koreksi kejadian
                      </Button>
                    }
                    title="Batalkan kejadian"
                    required
                    onConfirm={(reason) =>
                      act.run(
                        () => rpc("void_match_event", { _id: e.id, _reason: reason }),
                        "Kejadian dikoreksi.",
                      )
                    }
                  />
                )}
              </div>
              {e.note && <p className="text-sm mt-1">{e.note}</p>}
              {e.void_reason && <p className="text-xs mt-1">Koreksi: {e.void_reason}</p>}
            </div>
          ))}
        </div>
        {!d.events.length && <Empty title="Belum ada kejadian dicatat" />}
        {d.can_record && m.status === "live" && (
          <div className="mt-5">
            <RpcForm
              fn="record_match_event"
              fixed={{ _match: id }}
              label="Catat kejadian"
              fields={[
                { name: "_side", label: "Tim", options: { home: m.home_name, away: m.away_name } },
                {
                  name: "_kind",
                  label: "Kejadian",
                  options: {
                    gol: "Gol",
                    kartu_kuning: "Kartu kuning",
                    kartu_merah: "Kartu merah",
                    pergantian: "Pergantian",
                    catatan: "Catatan",
                  },
                },
                { name: "_minute", label: "Menit", type: "number", min: 0, max: 150 },
                { name: "_jersey", label: "Nomor punggung", type: "number", min: 1, max: 99 },
                { name: "_note", label: "Catatan (tanpa identitas sensitif)", type: "textarea" },
              ]}
            />
          </div>
        )}
      </Panel>
      <Panel
        title="Perangkat pertandingan"
        description="Penugasan sesuai mandat penyelenggara, bukan penerbitan lisensi resmi."
      >
        <div className="space-y-3">
          {d.officials.map((o) => (
            <div key={o.id} className="rounded-xl border p-3">
              <div className="flex flex-wrap justify-between gap-2">
                <p className="font-semibold">
                  {o.name} · {o.role.replaceAll("_", " ")}
                </p>
                <StatusPill status={o.status} />
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {o.mine && o.status === "assigned" && (
                  <>
                    <ActionButton
                      fn="respond_official"
                      args={{ _id: o.id, _accept: true }}
                      label="Terima penugasan"
                    />
                    <ActionButton
                      fn="respond_official"
                      args={{ _id: o.id, _accept: false }}
                      label="Tolak penugasan"
                    />
                  </>
                )}
                {d.can_manage && ["assigned", "accepted"].includes(o.status) && (
                  <ActionButton fn="remove_official" args={{ _id: o.id }} label="Cabut penugasan" />
                )}
              </div>
            </div>
          ))}
        </div>
        {!d.officials.length && <Empty title="Belum ada perangkat ditugaskan" />}
        {d.can_manage && ["scheduled", "postponed"].includes(m.status) && (
          <div className="mt-5">
            <RpcForm
              fn="assign_official"
              fixed={{ _match: id }}
              label="Tugaskan perangkat"
              fields={[
                { name: "_email", label: "Email akun perangkat", type: "email", required: true },
                {
                  name: "_role",
                  label: "Peran perangkat",
                  options: { wasit: "Wasit", asisten_wasit: "Asisten wasit", pengawas: "Pengawas" },
                },
              ]}
            />
          </div>
        )}
      </Panel>
      {(d.can_manage || myOfficial) && (
        <Panel title="Laporan pertandingan">
          {d.report ? (
            <div className="space-y-2 text-sm">
              <StatusPill status={d.report.status} />
              <p className="whitespace-pre-wrap">{d.report.summary}</p>
              {d.report.incidents && <p className="whitespace-pre-wrap">{d.report.incidents}</p>}
              <p className="text-muted-foreground">
                {d.report.author} · {fmtDateTime(d.report.updated_at)}
              </p>
              {d.report.review_note && <p>Catatan tinjauan: {d.report.review_note}</p>}
            </div>
          ) : (
            <Empty title="Laporan belum dikirim" />
          )}
          {myOfficial && m.status === "finished" && d.report_status !== "approved" && (
            <div className="mt-5">
              <RpcForm
                fn="submit_match_report"
                fixed={{ _match: id }}
                label="Kirim laporan"
                fields={[
                  {
                    name: "_summary",
                    label: "Ringkasan pertandingan",
                    type: "textarea",
                    required: true,
                    value: d.report?.summary ?? "",
                  },
                  {
                    name: "_incidents",
                    label: "Insiden (jangan cantumkan detail safeguarding)",
                    type: "textarea",
                    value: d.report?.incidents ?? "",
                  },
                ]}
              />
            </div>
          )}
          {d.can_manage && d.report_status === "submitted" && (
            <div className="mt-5">
              <RpcForm
                fn="review_match_report"
                fixed={{ _match: id }}
                label="Simpan tinjauan laporan"
                fields={[
                  {
                    name: "_approve",
                    type: "boolean",
                    label: "Keputusan laporan",
                    options: { true: "Setujui laporan", false: "Minta koreksi" },
                  },
                  { name: "_note", label: "Catatan tinjauan", type: "textarea" },
                ]}
              />
            </div>
          )}
        </Panel>
      )}
      {d.lineups && (
        <Panel title="Susunan pemain · akses terbatas">
          <div className="grid gap-4 sm:grid-cols-2">
            {(["home", "away"] as const).map((side) => (
              <div key={side}>
                <h3 className="font-bold mb-3">{side === "home" ? m.home_name : m.away_name}</h3>
                {d.lineups?.[side].map((p, i) => (
                  <p key={i} className="text-sm border-b py-2">
                    #{p.jersey_number ?? "—"} · {p.full_name ?? "Identitas tidak tersedia"}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </Panel>
      )}
      {d.can_manage && ["scheduled", "postponed"].includes(m.status) && (
        <Panel title="Ubah jadwal">
          <RpcForm
            fn="reschedule_match"
            fixed={{ _id: id }}
            label="Simpan perubahan jadwal"
            fields={[
              {
                name: "_venue",
                type: "uuid",
                label: "Venue baru",
                options: {
                  "": "Belum dipilih",
                  ...Object.fromEntries(d.venues.map((v) => [v.id, v.name])),
                },
                value: m.venue_id,
              },
              {
                name: "_scheduled_at",
                label: "Waktu baru (WITA)",
                type: "datetime-local",
                required: true,
              },
              { name: "_reason", label: "Alasan perubahan", type: "textarea", required: true },
            ]}
          />
          <div className="mt-4 flex gap-2">
            {(["postpone", "cancel"] as const).map((action) => (
              <ReasonDialog
                key={action}
                trigger={
                  <Button size="sm" variant="outline">
                    {action === "postpone" ? "Tunda pertandingan" : "Batalkan pertandingan"}
                  </Button>
                }
                title={action === "postpone" ? "Tunda pertandingan" : "Batalkan pertandingan"}
                required
                onConfirm={(reason) =>
                  act.run(
                    () => rpc("set_match_status", { _id: id, _action: action, _reason: reason }),
                    "Status diperbarui.",
                  )
                }
              />
            ))}
          </div>
        </Panel>
      )}
      {d.can_manage && ["finished", "validated"].includes(m.status) && (
        <Panel
          title="Koreksi hasil"
          description="Alasan dan skor sebelumnya tetap dicatat dalam audit."
        >
          <RpcForm
            fn="correct_match_result"
            fixed={{ _id: id }}
            label="Simpan koreksi hasil"
            fields={[
              {
                name: "_home_score",
                label: `Skor ${m.home_name}`,
                type: "number",
                value: m.home_score,
                min: 0,
                max: 99,
                required: true,
              },
              {
                name: "_away_score",
                label: `Skor ${m.away_name}`,
                type: "number",
                value: m.away_score,
                min: 0,
                max: 99,
                required: true,
              },
              { name: "_reason", label: "Alasan koreksi hasil", type: "textarea", required: true },
            ]}
          />
        </Panel>
      )}
    </div>
  );
}
