import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { orgQuery, childrenQuery, pageHead } from "@/lib/sfe-data";
import { ORG_TYPES, REGENCIES, ROLE_NAMES, fmtDate, rpc } from "@/lib/sfe";
import { useWorkspace } from "@/components/sfe/shell";
import {
  Panel,
  PageHeader,
  StatusPill,
  Empty,
  KeyVal,
  ReasonDialog,
  useAct,
} from "@/components/sfe/ui";
import { RpcForm, ActionButton } from "@/components/sfe/forms";
import { DocList, DocUpload } from "@/components/sfe/documents";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/_authenticated/organisasi/$id")({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(orgQuery(params.id)),
      context.queryClient.ensureQueryData(childrenQuery()),
    ]);
  },
  head: () => pageHead("Detail organisasi"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Organization,
});
function Organization() {
  const { id } = Route.useParams();
  const { data: d } = useSuspenseQuery(orgQuery(id));
  const { data: children } = useSuspenseQuery(childrenQuery());
  const { me } = useWorkspace();
  const act = useAct();
  const nav = useNavigate();
  const o = d.org;
  const own = me.memberships.some((m) => m.organization_id === id && m.role === "OWN");
  return (
    <div className="space-y-5">
      <Link to="/organisasi" className="text-sm font-semibold text-primary">
        ← Organisasi
      </Link>
      <PageHeader
        title={o.name}
        subtitle={`${ORG_TYPES[o.org_type]} · ${o.regency}`}
        action={<StatusPill status={o.status} />}
      />
      <Panel title="Tentang organisasi">
        <p className="mb-4 text-sm text-muted-foreground">
          {o.description ?? "Belum ada deskripsi."}
        </p>
        <dl>
          <KeyVal k="Alamat">{o.address ?? "—"}</KeyVal>
          <KeyVal k="Kontak">{o.contact_phone ?? "—"}</KeyVal>
          <KeyVal k="Email">{o.contact_email ?? "—"}</KeyVal>
        </dl>
        {o.status_note ? (
          <p className="mt-3 rounded-xl bg-warning-soft p-3 text-sm text-warning">
            {o.status_note}
          </p>
        ) : null}
      </Panel>
      {o.status === "verified" && ["klub", "ssb", "akademi"].includes(o.org_type) ? (
        <Panel
          title="Ajukan anak bergabung"
          description="Berikan persetujuan keanggotaan di profil anak terlebih dahulu."
        >
          {children.length ? (
            <RpcForm
              fn="request_affiliation"
              fixed={{ _org: id }}
              label="Kirim pengajuan anak"
              fields={[
                {
                  name: "_player",
                  label: "Pilih anak",
                  required: true,
                  options: Object.fromEntries(
                    children.map((c) => [
                      c.relationship.player_person_id,
                      c.person?.full_name ?? "Anak",
                    ]),
                  ),
                },
              ]}
            />
          ) : (
            <Empty title="Belum ada anak">
              <Link to="/anak" className="font-bold text-primary">
                Buat profil anak terlebih dahulu →
              </Link>
            </Empty>
          )}
        </Panel>
      ) : null}
      {d.manage ? (
        <>
          <Panel title="Dokumen & pengajuan">
            <DocList docs={d.docs} />
            <div className="mt-4">
              <DocUpload
                subjectType="organization"
                subjectId={id}
                docTypes={{
                  legalitas: "Legalitas organisasi",
                  profil_organisasi: "Profil organisasi",
                  surat_keterangan: "Surat keterangan",
                }}
              />
            </div>
            {["draft", "rejected"].includes(o.status) ? (
              <div className="mt-4">
                <ActionButton
                  fn="submit_organization"
                  args={{ _id: id }}
                  label="Kirim untuk verifikasi"
                  variant="default"
                />
              </div>
            ) : null}
          </Panel>
          <Panel
            title="Pemain & pengajuan"
            description="Data minimum pemain yang berafiliasi dengan organisasi ini."
          >
            {d.players.length ? (
              d.players.map((p) => (
                <div key={p.affiliation_id} className="border-b py-4">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <h3 className="font-bold">{p.full_name}</h3>
                      <p className="text-xs text-muted-foreground">
                        {p.football_id} · lahir {p.birth_year} · Wali: {p.guardian_name}
                      </p>
                    </div>
                    <StatusPill status={p.status} />
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Wali {p.guardian_verified ? "terverifikasi" : "belum terverifikasi"} ·
                    Persetujuan {p.consent_membership ? "aktif" : "belum aktif"}
                  </p>
                  {p.review_note ? <p className="mt-1 text-sm">{p.review_note}</p> : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {["requested", "pending_review"].includes(p.status) ? (
                      <>
                        <ActionButton
                          fn="review_affiliation"
                          args={{ _id: p.affiliation_id, _approve: true, _note: "" }}
                          label="Terima pemain"
                          variant="default"
                        />
                        <ReasonDialog
                          trigger={
                            <Button size="sm" variant="outline">
                              Tolak pemain
                            </Button>
                          }
                          title="Tolak pengajuan pemain"
                          required
                          onConfirm={(note) =>
                            act.run(
                              () =>
                                rpc("review_affiliation", {
                                  _id: p.affiliation_id,
                                  _approve: false,
                                  _note: note,
                                }),
                              "Pengajuan ditolak.",
                            )
                          }
                        />
                      </>
                    ) : null}
                    {p.status === "active" ? (
                      <>
                        {d.teams
                          .filter((t) => t.status === "active")
                          .map((t) => (
                            <Button key={t.id} asChild variant="outline" size="sm">
                              <Link to="/tim/$id" params={{ id: t.id }}>
                                Roster {t.name}
                              </Link>
                            </Button>
                          ))}
                        <ReasonDialog
                          trigger={
                            <Button variant="outline" size="sm">
                              Akhiri afiliasi
                            </Button>
                          }
                          title="Akhiri afiliasi pemain"
                          required
                          onConfirm={(reason) =>
                            act.run(
                              () =>
                                rpc("end_affiliation", { _id: p.affiliation_id, _reason: reason }),
                              "Afiliasi diakhiri.",
                            )
                          }
                        />
                      </>
                    ) : null}
                  </div>
                  {p.teams.map((t) => (
                    <p key={t.roster_id} className="mt-2 text-xs text-primary">
                      {t.team_name} · #{t.jersey_number ?? "—"}
                    </p>
                  ))}
                </div>
              ))
            ) : (
              <Empty title="Belum ada pengajuan pemain">
                Wali mengajukan anak melalui halaman organisasi ini.
              </Empty>
            )}
          </Panel>
          <Panel title="Tim organisasi">
            {d.teams.length ? (
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                {d.teams.map((t) => (
                  <Link
                    key={t.id}
                    to="/tim/$id"
                    params={{ id: t.id }}
                    className="rounded-xl border p-4"
                  >
                    <p className="font-bold">{t.name}</p>
                    <p className="my-2 text-xs text-muted-foreground">
                      {t.age_groups?.code} · Musim {t.season_year}
                    </p>
                    <StatusPill status={t.status} />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="mb-4">
                <Empty title="Belum ada tim" />
              </div>
            )}
            {o.status === "verified" ? (
              <RpcForm
                fn="create_team"
                fixed={{ _org: id }}
                label="Buat tim"
                onSuccess={(id) => {
                  if (typeof id === "string") void nav({ to: "/tim/$id", params: { id } });
                }}
                fields={[
                  { name: "_name", label: "Nama tim", required: true },
                  {
                    name: "_age_group",
                    label: "Kelompok usia",
                    options: Object.fromEntries(d.groups.map((g) => [g.id, g.code])),
                  },
                  {
                    name: "_season",
                    label: "Tahun musim",
                    type: "number",
                    value: new Date().getFullYear(),
                    min: 2020,
                    max: 2100,
                    required: true,
                  },
                ]}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Tim tersedia setelah organisasi terverifikasi.
              </p>
            )}
          </Panel>
          <Panel title="Anggota & undangan staf">
            {d.members.map((m) => (
              <div key={m.membership_id} className="border-b py-3">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-bold">{m.full_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {ROLE_NAMES[m.role]} · {m.email}
                    </p>
                  </div>
                  <StatusPill status={m.status} />
                </div>
                {m.status === "active" && m.role !== "OWN" ? (
                  <div className="mt-2">
                    <ReasonDialog
                      trigger={
                        <Button variant="outline" size="sm">
                          Akhiri keanggotaan
                        </Button>
                      }
                      title="Akhiri keanggotaan staf"
                      required
                      onConfirm={(reason) =>
                        act.run(
                          () => rpc("end_membership", { _id: m.membership_id, _reason: reason }),
                          "Keanggotaan diakhiri.",
                        )
                      }
                    />
                  </div>
                ) : null}
              </div>
            ))}
            {o.status === "verified" ? (
              <div className="mt-5">
                <RpcForm
                  fn="invite_staff"
                  fixed={{ _org: id, _team: null }}
                  label="Kirim undangan"
                  fields={[
                    { name: "_email", label: "Email staf", type: "email", required: true },
                    {
                      name: "_role",
                      label: "Peran staf",
                      options: own
                        ? { OADM: "Admin organisasi", COA: "Pelatih", TST: "Staf tim" }
                        : { COA: "Pelatih", TST: "Staf tim" },
                    },
                  ]}
                />
                <p className="mt-2 text-xs text-muted-foreground">
                  Staf menerima undangan di aplikasi menggunakan email yang sama. Tidak mengirim
                  email otomatis.
                </p>
              </div>
            ) : null}
            {d.invites.map((i) => (
              <div
                key={i.id}
                className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"
              >
                <span className="text-sm">
                  {i.email} · {ROLE_NAMES[i.role]}
                </span>
                <StatusPill status={i.status} />
                {i.status === "pending" ? (
                  <ActionButton
                    fn="revoke_invitation"
                    args={{ _id: i.id }}
                    label="Cabut undangan"
                  />
                ) : null}
              </div>
            ))}
          </Panel>
          <Panel title="Pengaturan organisasi">
            <RpcForm
              fn="update_organization"
              fixed={{ _id: id }}
              fields={[
                { name: "_name", label: "Nama organisasi", value: o.name, required: true },
                {
                  name: "_org_type",
                  label: "Jenis organisasi",
                  value: o.org_type,
                  options: ORG_TYPES,
                },
                {
                  name: "_regency",
                  label: "Kabupaten/Kota",
                  value: o.regency,
                  options: Object.fromEntries(REGENCIES.map((r) => [r, r])),
                },
                { name: "_address", label: "Alamat", value: o.address },
                { name: "_phone", label: "Telepon", value: o.contact_phone },
                { name: "_email", label: "Email", value: o.contact_email, type: "email" },
                {
                  name: "_description",
                  label: "Deskripsi",
                  value: o.description,
                  type: "textarea",
                },
              ]}
            />
            <p className="mt-3 text-xs text-muted-foreground">
              Nama, jenis, dan wilayah organisasi terverifikasi hanya berubah melalui koreksi.
            </p>
            {o.status === "verified" ? (
              <div className="mt-5 border-t pt-4">
                <RpcForm
                  fn="create_correction_request"
                  fixed={{ _subject_type: "organization", _subject_id: id }}
                  label="Ajukan koreksi"
                  fields={[
                    {
                      name: "_field",
                      label: "Data koreksi",
                      options: { name: "Nama", org_type: "Jenis organisasi", regency: "Wilayah" },
                    },
                    { name: "_proposed", label: "Nilai yang benar", required: true },
                    { name: "_reason", label: "Alasan", type: "textarea", required: true },
                  ]}
                />
              </div>
            ) : null}
          </Panel>
        </>
      ) : null}
      {d.reviews.length ? (
        <Panel title="Riwayat verifikasi">
          {d.reviews.map((r) => (
            <div key={r.id} className="border-b py-3 text-sm">
              <div className="flex flex-wrap gap-2">
                <StatusPill status={r.from_status ?? "draft"} />
                <span>→</span>
                <StatusPill status={r.to_status} />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {fmtDate(r.created_at)} · {r.note}
              </p>
            </div>
          ))}
        </Panel>
      ) : null}
    </div>
  );
}
