import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { childQuery, organizationsQuery, pageHead } from "@/lib/sfe-data";
import { rpc, REGENCIES, POSITIONS, fmtDate, fmtDateTime, FIELD_NAMES } from "@/lib/sfe";
import {
  PageHeader,
  Panel,
  StatusPill,
  Pill,
  Empty,
  KeyVal,
  ReasonDialog,
  useAct,
} from "@/components/sfe/ui";
import { RpcForm, ActionButton } from "@/components/sfe/forms";
import { DocList, DocUpload } from "@/components/sfe/documents";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { downloadJson } from "@/lib/sfe-export";
export const Route = createFileRoute("/_authenticated/anak/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(childQuery(params.id)),
  head: () => pageHead("Profil anak"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Child,
});
function Child() {
  const { id } = Route.useParams();
  const { data: d } = useSuspenseQuery(childQuery(id));
  const act = useAct();
  const relation = d.relations[0];
  return (
    <div className="space-y-5">
      <Link to="/anak" className="text-sm font-semibold text-primary">
        ← Anak saya
      </Link>
      <PageHeader
        title={d.person.full_name}
        subtitle={d.profile.football_id}
        action={<Pill>Profil privat</Pill>}
      />
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            downloadJson(`SFE-portabilitas-${d.profile.football_id}.json`, {
              exported_at: new Date().toISOString(),
              identity: d.person,
              player_profile: d.profile,
              guardian_relationships: d.relations,
              consent_purposes: d.purposes,
              consents: d.consents,
              consent_history: d.history,
              affiliations: d.affiliations,
              roster_history: d.rosters,
              documents_metadata: d.docs,
              correction_requests: d.corrections,
            })
          }
        >
          <Download className="mr-2 size-4" />
          Unduh arsip data anak
        </Button>
      </div>
      <Panel title="Identitas pemain">
        <dl>
          <KeyVal k="Tanggal lahir">{fmtDate(d.person.birth_date)}</KeyVal>
          <KeyVal k="Jenis kelamin">{d.person.gender === "L" ? "Laki-laki" : "Perempuan"}</KeyVal>
          <KeyVal k="Kabupaten/Kota">{d.person.regency ?? "—"}</KeyVal>
          <KeyVal k="Hubungan wali">
            {relation ? <StatusPill status={relation.status} /> : "—"}
          </KeyVal>
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">
          Perubahan identitas memerlukan permintaan koreksi dan pemeriksaan Verifier SFE.
        </p>
      </Panel>
      <Panel
        title="Lengkapi hubungan wali"
        description="Unggah bukti hubungan. Verifier SFE memeriksa sebelum anak dapat masuk roster."
      >
        {relation?.review_note ? (
          <p className="mb-3 text-sm text-destructive">{relation.review_note}</p>
        ) : null}
        <DocList docs={d.docs} />
        {relation && relation.status !== "verified" ? (
          <div className="mt-4">
            <DocUpload
              subjectType="guardian_relationship"
              subjectId={relation.id}
              docTypes={{
                kartu_keluarga: "Kartu keluarga",
                akta_kelahiran: "Akta kelahiran",
                bukti_perwalian: "Bukti perwalian",
              }}
            />
          </div>
        ) : null}
      </Panel>
      <Panel
        title="Persetujuan per tujuan"
        description="Anda dapat menolak atau menarik setiap tujuan secara terpisah."
      >
        <div className="divide-y">
          {d.purposes.map((p) => {
            const c = d.consents.find((c) => c.purpose_code === p.code);
            return (
              <div key={p.code} className="py-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <h3 className="font-bold">{p.name}</h3>
                  <StatusPill status={c?.status ?? "not_requested"} />
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{p.description}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Versi pemberitahuan {p.notice_version}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <ActionButton
                    fn="set_consent"
                    args={{ _player: id, _purpose: p.code, _grant: true }}
                    label="Setujui"
                    variant="default"
                    disabled={c?.status === "granted"}
                  />
                  <ReasonDialog
                    trigger={
                      <Button size="sm" variant="outline">
                        {c?.status === "granted" ? "Tarik persetujuan" : "Tidak setuju"}
                      </Button>
                    }
                    title={`Persetujuan: ${p.name}`}
                    description={
                      p.code === "keanggotaan"
                        ? "Menarik persetujuan mengakhiri roster dan menangguhkan afiliasi yang bergantung padanya."
                        : "Keputusan Anda akan dicatat dalam riwayat."
                    }
                    confirmLabel="Konfirmasi keputusan"
                    onConfirm={() =>
                      act.run(
                        () => rpc("set_consent", { _player: id, _purpose: p.code, _grant: false }),
                        "Keputusan tersimpan.",
                      )
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
      <Panel
        title="Bergabung dengan klub / SSB"
        description="Organisasi harus terverifikasi. Persetujuan keanggotaan harus aktif."
      >
        <Link to="/organisasi" className="text-sm font-semibold text-primary">
          Cari organisasi & ajukan anak →
        </Link>
        <div className="mt-4 space-y-3">
          {d.affiliations.length ? (
            d.affiliations.map((a) => (
              <div key={a.id} className="rounded-xl border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    to="/organisasi/$id"
                    params={{ id: a.organization_id }}
                    className="font-bold"
                  >
                    {a.organizations?.name ?? "Organisasi"}
                  </Link>
                  <StatusPill status={a.status} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {a.review_note ?? a.end_reason ?? fmtDate(a.created_at)}
                </p>
                {["active", "suspended", "requested", "pending_review"].includes(a.status) ? (
                  <div className="mt-3">
                    <ReasonDialog
                      trigger={
                        <Button variant="outline" size="sm">
                          Akhiri afiliasi
                        </Button>
                      }
                      title="Akhiri afiliasi?"
                      description="Roster terkait juga akan diakhiri."
                      required
                      onConfirm={(reason) =>
                        act.run(
                          () => rpc("end_affiliation", { _id: a.id, _reason: reason }),
                          "Afiliasi diakhiri.",
                        )
                      }
                    />
                  </div>
                ) : null}
              </div>
            ))
          ) : (
            <Empty title="Belum bergabung">
              Ajukan anak ke organisasi terverifikasi melalui halaman organisasi.
            </Empty>
          )}
        </div>
      </Panel>
      <Panel title="Tim & riwayat roster">
        {d.rosters.length ? (
          d.rosters.map((r) => (
            <div key={r.id} className="flex flex-wrap justify-between gap-2 border-b py-3">
              <div>
                <p className="font-semibold">
                  {r.teams?.name ?? "Tim"} · #{r.jersey_number ?? "—"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {fmtDate(r.valid_from)} · {r.end_reason ?? ""}
                </p>
              </div>
              <StatusPill status={r.status} />
            </div>
          ))
        ) : (
          <Empty title="Belum masuk roster">
            Admin organisasi memasukkan anak setelah afiliasi dan hubungan wali terverifikasi.
          </Empty>
        )}
      </Panel>
      <Panel title="Profil sepakbola">
        <RpcForm
          fn="update_child_football_profile"
          fixed={{ _player: id }}
          fields={[
            {
              name: "_position",
              label: "Posisi",
              value: d.profile.position,
              options: { "": "Belum ditentukan", ...POSITIONS },
            },
            {
              name: "_dominant_foot",
              label: "Kaki dominan",
              value: d.profile.dominant_foot,
              options: {
                "": "Belum ditentukan",
                kanan: "Kanan",
                kiri: "Kiri",
                keduanya: "Keduanya",
              },
            },
          ]}
        />
      </Panel>
      <Panel title="Ajukan koreksi identitas">
        <RpcForm
          fn="create_correction_request"
          label="Kirim permintaan koreksi"
          fixed={{ _subject_type: "person", _subject_id: id }}
          fields={[
            {
              name: "_field",
              label: "Data yang dikoreksi",
              options: Object.fromEntries(
                Object.entries(FIELD_NAMES).filter(([k]) =>
                  ["full_name", "birth_date", "gender", "regency"].includes(k),
                ),
              ),
            },
            {
              name: "_proposed",
              label: "Nilai yang benar",
              required: true,
              hint: "Tanggal: YYYY-MM-DD; jenis kelamin: L atau P.",
            },
            { name: "_reason", label: "Alasan koreksi", type: "textarea", required: true },
          ]}
        />
        {d.corrections.map((c) => (
          <div
            key={c.id}
            className="mt-3 flex flex-wrap justify-between gap-2 rounded-xl border p-3"
          >
            <span className="text-sm">
              {c.case_number} · {FIELD_NAMES[c.field_name]} → {c.proposed_value}
            </span>
            <StatusPill status={c.status} />
          </div>
        ))}
      </Panel>
      <Panel
        title="Riwayat persetujuan"
        description="50 perubahan terbaru; riwayat sebelumnya tetap disimpan."
      >
        {d.history.map((h) => (
          <div key={h.id} className="border-b py-3 text-sm">
            <p className="font-semibold">
              {d.purposes.find((p) => p.code === h.purpose_code)?.name ?? h.purpose_code}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <StatusPill status={h.from_status ?? "not_requested"} />
              <span>→</span>
              <StatusPill status={h.to_status} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {fmtDateTime(h.created_at)} · {h.actor_authority} · v{h.notice_version}
            </p>
          </div>
        ))}
      </Panel>
    </div>
  );
}
