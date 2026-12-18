import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { verifierQuery, pageHead } from "@/lib/sfe-data";
import { meQuery, ORG_TYPES, FIELD_NAMES } from "@/lib/sfe";
import { RpcForm, ActionButton } from "@/components/sfe/forms";
import { DocList, openDocument } from "@/components/sfe/documents";
import { PageHeader, Panel, Empty, StatusPill } from "@/components/sfe/ui";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/_authenticated/verifikasi")({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (!me.platform_roles.includes("VER"))
      throw new Error("Halaman ini hanya untuk Verifier SFE.");
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(verifierQuery),
  head: () => pageHead("Verifikasi SFE"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Verifier,
});
function Verifier() {
  const { data: d } = useSuspenseQuery(verifierQuery);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Verifikasi SFE"
        subtitle="Periksa bukti, catat sumber, dan jaga pemisahan tugas."
      />
      <p className="rounded-xl bg-info-soft p-4 text-sm text-info">
        Anda tidak boleh memverifikasi organisasi yang Anda ikuti, hubungan wali sendiri, dokumen
        sendiri, atau koreksi sendiri.
      </p>
      <Panel title="Pengajuan organisasi">
        {d.organizations.length ? (
          d.organizations.map((o) => (
            <div key={o.id} className="border-b py-5">
              <div className="flex flex-wrap justify-between gap-2">
                <h3 className="font-bold">{o.name}</h3>
                <StatusPill status={o.status} />
              </div>
              <p className="my-3 text-sm text-muted-foreground">
                {ORG_TYPES[o.org_type]} · {o.regency} · Pengaju: {o.applicant_name}
              </p>
              <DocList docs={o.documents} />
              <div className="mt-4">
                <RpcForm
                  fn="review_organization"
                  fixed={{ _id: o.id }}
                  label="Simpan hasil pemeriksaan"
                  fields={[
                    {
                      name: "_action",
                      label: "Keputusan organisasi",
                      options: {
                        start_review: "Mulai tinjauan",
                        verify: "Verifikasi",
                        reject: "Tolak",
                      },
                    },
                    {
                      name: "_note",
                      label: "Catatan / alasan penolakan",
                      type: "textarea",
                      required: true,
                    },
                  ]}
                />
              </div>
            </div>
          ))
        ) : (
          <Empty title="Tidak ada pengajuan organisasi" />
        )}
      </Panel>
      <Panel title="Hubungan wali–anak">
        {d.guardians.length ? (
          d.guardians.map((g) => (
            <div key={g.id} className="border-b py-5">
              <h3 className="font-bold">
                {g.child_name} · {g.child_birth_year}
              </h3>
              <p className="my-3 text-sm text-muted-foreground">
                Wali: {g.guardian_name} · {g.relation_type}
              </p>
              <DocList docs={g.documents} />
              <div className="mt-4">
                <RpcForm
                  fn="review_guardian"
                  fixed={{ _id: g.id, _approve: true }}
                  label="Verifikasi hubungan wali"
                  fields={[
                    { name: "_source", label: "Sumber / cara verifikasi", required: true },
                    { name: "_note", label: "Catatan", type: "textarea" },
                  ]}
                />
              </div>
              <div className="mt-4">
                <RpcForm
                  fn="review_guardian"
                  fixed={{ _id: g.id, _approve: false, _source: "" }}
                  label="Tolak hubungan wali"
                  fields={[
                    { name: "_note", label: "Alasan penolakan", type: "textarea", required: true },
                  ]}
                />
              </div>
            </div>
          ))
        ) : (
          <Empty title="Tidak ada bukti wali menunggu">
            Hubungan baru masuk antrean setelah wali mengunggah bukti.
          </Empty>
        )}
      </Panel>
      <Panel title="Kredensial pelatih">
        {d.credentials.length ? (
          d.credentials.map((c) => (
            <div key={c.id} className="border-b py-5">
              <h3 className="font-bold">
                {c.owner_name} · {c.title}
              </h3>
              <p className="my-2 text-sm text-muted-foreground">
                Penerbit yang dinyatakan: {c.issuer ?? "—"}
              </p>
              <Button variant="outline" size="sm" onClick={() => openDocument(c.id)}>
                Lihat dokumen
              </Button>
              <div className="mt-4">
                <RpcForm
                  fn="review_document"
                  fixed={{ _id: c.id, _approve: true }}
                  label="Verifikasi dokumen"
                  fields={[
                    { name: "_source", label: "Sumber pemeriksaan", required: true },
                    { name: "_note", label: "Catatan", type: "textarea" },
                  ]}
                />
              </div>
              <div className="mt-4">
                <RpcForm
                  fn="review_document"
                  fixed={{ _id: c.id, _approve: false, _source: "" }}
                  label="Tolak dokumen"
                  fields={[
                    { name: "_note", label: "Alasan penolakan", type: "textarea", required: true },
                  ]}
                />
              </div>
            </div>
          ))
        ) : (
          <Empty title="Tidak ada kredensial menunggu" />
        )}
      </Panel>
      <Panel title="Koreksi identitas">
        {d.corrections.length ? (
          d.corrections.map((c) => (
            <div key={c.id} className="border-b py-5">
              <h3 className="font-bold">
                {c.case_number} · {c.subject_name}
              </h3>
              <p className="mt-2 text-sm">
                {FIELD_NAMES[c.field_name]}: {c.current_value} → {c.proposed_value}
              </p>
              <p className="my-3 text-sm text-muted-foreground">
                {c.requester_name}: {c.reason}
              </p>
              <ActionButton
                fn="review_correction"
                args={{ _id: c.id, _approve: true, _note: "" }}
                label="Setujui koreksi"
                variant="default"
              />
              <div className="mt-4">
                <RpcForm
                  fn="review_correction"
                  fixed={{ _id: c.id, _approve: false }}
                  label="Tolak koreksi"
                  fields={[
                    {
                      name: "_note",
                      label: "Alasan penolakan koreksi",
                      required: true,
                      type: "textarea",
                    },
                  ]}
                />
              </div>
            </div>
          ))
        ) : (
          <Empty title="Tidak ada koreksi menunggu" />
        )}
      </Panel>
      <Panel title="Organisasi terverifikasi / ditangguhkan">
        {d.verified_organizations.map((o) => (
          <div key={o.id} className="border-b py-4">
            <div className="mb-3 flex flex-wrap justify-between gap-2">
              <p className="font-bold">{o.name}</p>
              <StatusPill status={o.status} />
            </div>
            <RpcForm
              fn="review_organization"
              fixed={{ _id: o.id, _action: o.status === "verified" ? "suspend" : "reinstate" }}
              label={o.status === "verified" ? "Tangguhkan organisasi" : "Aktifkan kembali"}
              fields={[
                {
                  name: "_note",
                  label: "Alasan perubahan status",
                  type: "textarea",
                  required: true,
                },
              ]}
            />
          </div>
        ))}
      </Panel>
    </div>
  );
}
