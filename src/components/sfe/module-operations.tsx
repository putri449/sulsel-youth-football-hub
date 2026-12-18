import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  scheduleQuery,
  officialsQuery,
  trainingQuery,
  developmentQuery,
  associationQuery,
  billingQuery,
  type DevelopmentNote,
} from "@/lib/sfe-data";
import { fmtDateTime } from "@/lib/sfe";
import { Panel, Empty, StatusPill, Pill } from "./ui";
import { RpcForm, ActionButton } from "./forms";
import { Button } from "@/components/ui/button";
import { InvoiceInfo, money } from "./module-common";
import { exportTrainingAttendance } from "@/lib/sfe-export";
import { useState } from "react";
export function ScheduleModule() {
  const { data: d } = useSuspenseQuery(scheduleQuery);
  return (
    <div className="space-y-5">
      <Panel
        title="Agenda pertandingan Anda"
        description="Pertandingan organisasi, tim anak, dan penugasan perangkat."
      >
        {d.matches.map((m) => (
          <div key={m.id} className="border-b py-4">
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="font-bold">
                {m.home_name} vs {m.away_name}
              </h3>
              <StatusPill status={m.status} />
            </div>
            <p className="mt-2 text-sm">
              {m.competition} · {fmtDateTime(m.at)} WITA · {m.venue_name ?? "Venue belum dipilih"}
            </p>
            <Button asChild size="sm" variant="outline" className="mt-3">
              <Link to="/pertandingan/$id" params={{ id: m.id }}>
                Buka pertandingan
              </Link>
            </Button>
          </div>
        ))}
        {!d.matches.length && <Empty title="Belum ada pertandingan untuk Anda" />}
      </Panel>
      <Panel title="Agenda latihan">
        {d.trainings.map((s) => (
          <div key={s.id} className="border-b py-4">
            <h3 className="font-bold">
              {s.title} · {s.team_name}
            </h3>
            <p className="my-2 text-sm">
              {fmtDateTime(s.at)} WITA · {s.location ?? "Lokasi belum diisi"}
            </p>
            <StatusPill status={s.status} />
            {s.can_open && (
              <Button asChild size="sm" className="ml-3" variant="outline">
                <Link to="/latihan/$id" params={{ id: s.id }}>
                  Buka sesi
                </Link>
              </Button>
            )}
          </div>
        ))}
        {!d.trainings.length && <Empty title="Belum ada latihan untuk Anda" />}
      </Panel>
    </div>
  );
}
export function OfficialsModule({ reports = false }: { reports?: boolean }) {
  const { data: d } = useSuspenseQuery(officialsQuery);
  return (
    <div className="space-y-5">
      <Panel title={reports ? "Laporan tugas Anda" : "Penugasan Anda"}>
        {d.assignments.map((a) => (
          <div key={a.id} className="border-b py-4">
            <h3 className="font-bold">
              {a.home_name} vs {a.away_name}
            </h3>
            <p className="text-sm mt-2">
              {a.competition} · {fmtDateTime(a.scheduled_at)} WITA · {a.role.replaceAll("_", " ")}
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              <StatusPill status={reports ? (a.report_status ?? "not_requested") : a.status} />
              {a.status === "assigned" && (
                <>
                  <ActionButton
                    fn="respond_official"
                    args={{ _id: a.id, _accept: true }}
                    label="Terima penugasan"
                  />
                  <ActionButton
                    fn="respond_official"
                    args={{ _id: a.id, _accept: false }}
                    label="Tolak penugasan"
                  />
                </>
              )}
              <Button asChild variant="outline" size="sm">
                <Link to="/pertandingan/$id" params={{ id: a.match_id }}>
                  {reports ? "Buka laporan" : "Buka pertandingan"}
                </Link>
              </Button>
            </div>
          </div>
        ))}
        {!d.assignments.length && (
          <Empty title="Belum ada penugasan">
            Penyelenggara menugaskan akun dewasa pada pertandingan; undangan harus Anda terima.
          </Empty>
        )}
      </Panel>
      <Panel title={reports ? "Laporan menunggu tinjauan" : "Perangkat event yang Anda kelola"}>
        {d.managed.map((m) => (
          <div key={m.match_id} className="border-b py-4">
            <h3 className="font-bold">
              {m.home_name} vs {m.away_name}
            </h3>
            <p className="text-sm mt-2">
              {m.competition} · {fmtDateTime(m.scheduled_at)} WITA
            </p>
            <div className="my-3 flex flex-wrap gap-2">
              {reports ? (
                <StatusPill status={m.report_status ?? "not_requested"} />
              ) : (
                m.officials.map((o) => (
                  <Pill key={o.id}>
                    {o.name} · {o.role.replaceAll("_", " ")} ·{" "}
                    {o.status === "accepted" ? "diterima" : "menunggu"}
                  </Pill>
                ))
              )}
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/pertandingan/$id" params={{ id: m.match_id }}>
                {reports ? "Tinjau laporan" : "Atur penugasan"}
              </Link>
            </Button>
          </div>
        ))}
        {!d.managed.length && <Empty title="Belum ada pertandingan yang Anda kelola" />}
      </Panel>
    </div>
  );
}
export function TrainingModule() {
  const { data: d } = useSuspenseQuery(trainingQuery);
  const [attendancePeriod, setAttendancePeriod] = useState<"monthly" | "semester">("monthly");
  return (
    <div className="space-y-5">
      <Panel title="Rencanakan latihan">
        {d.teams.length ? (
          <RpcForm
            fn="create_training_session"
            label="Buat sesi latihan"
            fields={[
              {
                name: "_team",
                label: "Tim",
                options: Object.fromEntries(
                  d.teams.map((t) => [t.team_id, `${t.org_name} · ${t.team_name}`]),
                ),
                required: true,
              },
              { name: "_title", label: "Judul sesi", required: true },
              {
                name: "_scheduled_at",
                label: "Waktu latihan (WITA)",
                type: "datetime-local",
                required: true,
              },
              { name: "_location", label: "Lokasi latihan" },
              { name: "_focus", label: "Fokus pembelajaran", type: "textarea" },
            ]}
          />
        ) : (
          <Empty title="Belum ada tim yang Anda kelola">
            Pengurus organisasi dan pelatih yang ditugaskan dapat merencanakan latihan.
          </Empty>
        )}
      </Panel>
      <Panel title="Sesi tim Anda · 120 hari terakhir">
        {d.sessions.map((s) => (
          <div key={s.id} className="border-b py-4">
            <div className="flex flex-wrap gap-2 justify-between">
              <h3 className="font-bold">
                {s.title} · {s.team_name}
              </h3>
              <StatusPill status={s.status} />
            </div>
            <p className="my-2 text-sm">
              {fmtDateTime(s.scheduled_at)} WITA · {s.location ?? "Lokasi belum diisi"} · Hadir{" "}
              {s.present}/{s.recorded}
            </p>
            <Button asChild size="sm" variant="outline">
              <Link to="/latihan/$id" params={{ id: s.id }}>
                Buka presensi & sesi
              </Link>
            </Button>
          </div>
        ))}
        {!d.sessions.length && <Empty title="Belum ada sesi latihan" />}
      </Panel>
      <Panel
        title="Latihan anak Anda"
        action={
          d.children.length ? (
            <div className="flex items-center gap-2">
              <select
                className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                value={attendancePeriod}
                onChange={(event) =>
                  setAttendancePeriod(event.target.value as "monthly" | "semester")
                }
                aria-label="Periode rekap kehadiran"
              >
                <option value="monthly">Bulanan</option>
                <option value="semester">Semester</option>
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => exportTrainingAttendance(d.children, attendancePeriod)}
              >
                Unduh rekap
              </Button>
            </div>
          ) : undefined
        }
      >
        {d.children.map((s, i) => (
          <div key={`${s.id}-${i}`} className="border-b py-4">
            <h3 className="font-bold">
              {s.child_name} · {s.title}
            </h3>
            <p className="mt-2 text-sm">
              {s.team_name} · {fmtDateTime(s.scheduled_at)} WITA
            </p>
            <div className="my-2 flex gap-2">
              <StatusPill status={s.status} />
              <StatusPill status={s.attendance ?? "not_requested"} />
            </div>
            {s.notes && <p className="text-sm">{s.notes}</p>}
          </div>
        ))}
        {!d.children.length && <Empty title="Belum ada latihan anak" />}
      </Panel>
    </div>
  );
}
function Notes({ notes }: { notes: DevelopmentNote[] }) {
  return notes.length ? (
    <div className="space-y-3 mt-4">
      {notes.map((n) => (
        <div key={n.id} className="rounded-xl bg-muted/40 p-4">
          <p className="text-sm whitespace-pre-wrap">{n.observation}</p>
          {n.focus && <p className="text-sm mt-2 font-semibold">Fokus: {n.focus}</p>}
          <p className="text-xs text-muted-foreground mt-2">
            {n.author} · {n.team_name} · {fmtDateTime(n.created_at)}
          </p>
        </div>
      ))}
    </div>
  ) : (
    <p className="mt-3 text-sm text-muted-foreground">Belum ada catatan.</p>
  );
}
export function DevelopmentModule() {
  const { data: d } = useSuspenseQuery(developmentQuery);
  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-info-soft text-info p-4 text-sm">
        Catatan kualitatif privat, bukan ranking atau prediksi potensi. Wali memegang kendali
        persetujuan.
      </div>
      {d.players.map((p) => (
        <Panel
          key={`${p.team_id}-${p.player_person_id}`}
          title={`${p.full_name} · ${p.team_name}`}
          action={
            <Pill tone={p.consent ? "success" : "warning"}>
              {p.consent ? "Persetujuan aktif" : "Persetujuan belum aktif"}
            </Pill>
          }
        >
          <Notes notes={p.notes} />
          {p.consent && (
            <div className="mt-5">
              <RpcForm
                fn="add_development_note"
                fixed={{ _player: p.player_person_id, _team: p.team_id }}
                label="Tambah catatan perkembangan"
                fields={[
                  {
                    name: "_observation",
                    label: "Pengamatan & proses belajar",
                    type: "textarea",
                    required: true,
                  },
                  { name: "_focus", label: "Fokus latihan berikutnya", type: "textarea" },
                ]}
              />
            </div>
          )}
        </Panel>
      ))}
      {d.children.map((p) => (
        <Panel key={p.player_person_id} title={`Perkembangan ${p.full_name}`}>
          <div className="flex flex-wrap gap-2">
            {Object.entries(p.attendance).map(([s, n]) => (
              <Pill key={s}>
                {s}: {n}
              </Pill>
            ))}
          </div>
          <Notes notes={p.notes} />
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link to="/anak/$id" params={{ id: p.player_person_id }}>
              Kelola persetujuan anak
            </Link>
          </Button>
        </Panel>
      ))}
      {!d.players.length && !d.children.length && (
        <Empty title="Belum ada pemain dalam lingkup Anda">
          Pelatih melihat roster tim yang ditugaskan; wali melihat anaknya sendiri.
        </Empty>
      )}
    </div>
  );
}
export function AssociationModule() {
  const { data: d } = useSuspenseQuery(associationQuery);
  const labels: Record<string, string> = {
    organizations: "Organisasi terverifikasi",
    players: "Pemain terdaftar",
    active_rosters: "Roster aktif",
    teams: "Tim aktif",
    coaches: "Pelatih aktif",
    competitions: "Event terpublikasi",
    matches_validated: "Hasil disahkan",
    trainings: "Latihan selesai",
  };
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Object.entries(d.totals).map(([k, n]) => (
          <Panel key={k}>
            <p className="text-3xl font-bold text-primary">{n}</p>
            <p className="text-xs mt-2">{labels[k] ?? k}</p>
          </Panel>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        Agregat platform untuk petugas berwenang; kelompok berisi kurang dari 3 anak disembunyikan.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {[
          ["Organisasi per wilayah", d.orgs_by_regency],
          ["Organisasi per jenis", d.orgs_by_type],
          ["Tim per kelompok usia", d.teams_by_age],
          ["Pemain per wilayah", d.players_by_regency],
          ["Pemain per tahun lahir", d.players_by_birth_year],
          ["Event per status", d.competitions_by_status],
        ].map(([title, rows]) => (
          <Panel key={String(title)} title={String(title)}>
            {(rows as { label: string; n: number | null }[]).map((r) => (
              <div key={r.label} className="flex justify-between border-b py-3 text-sm gap-3">
                <span>{r.label}</span>
                <strong>{r.n ?? "Disembunyikan (<3)"}</strong>
              </div>
            ))}
          </Panel>
        ))}
      </div>
    </div>
  );
}
export function BillingModule() {
  const { data: d } = useSuspenseQuery(billingQuery);
  return (
    <div className="space-y-5">
      <div className="rounded-xl p-4 bg-info-soft text-info text-sm">
        Tagihan nyata diterbitkan saat pendaftaran disetujui jika kategori berbayar. Pembayaran di
        luar aplikasi dicatat manual oleh penyelenggara; tidak ada wallet atau pembayaran online.
      </div>
      {d.summary && (
        <Panel title="Ringkasan keuangan platform">
          <div className="grid grid-cols-2 gap-4">
            {[
              ["Tagihan diterbitkan", money(d.summary.issued_total)],
              ["Dibayar", money(d.summary.paid_total)],
              ["Belum dibayar", money(d.summary.outstanding)],
              ["Lewat jatuh tempo", String(d.summary.overdue)],
            ].map(([l, v]) => (
              <div key={l}>
                <p className="text-xs text-muted-foreground">{l}</p>
                <p className="mt-1 font-bold">{v}</p>
              </div>
            ))}
          </div>
        </Panel>
      )}
      <Panel title="Tagihan yang Anda terbitkan">
        {d.issued.map((i) => (
          <div key={i.id} className="border-b py-5">
            <div className="flex flex-wrap gap-2 justify-between mb-3">
              <h3 className="font-bold">{i.number}</h3>
              <StatusPill status={i.status} />
            </div>
            <InvoiceInfo invoice={i} />
            {i.status === "issued" && (
              <div className="mt-4 space-y-4">
                <RpcForm
                  fn="mark_invoice_paid"
                  fixed={{ _id: i.id }}
                  label="Konfirmasi pembayaran diterima"
                  fields={[
                    {
                      name: "_method",
                      label: "Metode pembayaran",
                      options: { transfer: "Transfer bank", tunai: "Tunai", lainnya: "Lainnya" },
                    },
                    { name: "_reference", label: "Nomor referensi / kuitansi", required: true },
                  ]}
                />
                <RpcForm
                  fn="void_invoice"
                  fixed={{ _id: i.id }}
                  label="Batalkan tagihan"
                  fields={[{ name: "_reason", label: "Alasan pembatalan tagihan", required: true }]}
                />
              </div>
            )}
          </div>
        ))}
        {!d.issued.length && <Empty title="Belum ada tagihan diterbitkan" />}
      </Panel>
      <Panel title="Tagihan untuk organisasi Anda">
        {d.payable.map((i) => (
          <div key={i.id} className="border-b py-5">
            <div className="flex flex-wrap gap-2 justify-between mb-3">
              <h3 className="font-bold">{i.number}</h3>
              <StatusPill status={i.status} />
            </div>
            <InvoiceInfo invoice={i} />
          </div>
        ))}
        {!d.payable.length && <Empty title="Tidak ada tagihan untuk organisasi Anda" />}
      </Panel>
    </div>
  );
}
