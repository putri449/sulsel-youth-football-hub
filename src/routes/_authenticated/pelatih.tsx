import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { coachQuery, pageHead } from "@/lib/sfe-data";
import { meQuery } from "@/lib/sfe";
import { useWorkspace } from "@/components/sfe/shell";
import { PageHeader, Panel, Empty } from "@/components/sfe/ui";
import { RpcForm } from "@/components/sfe/forms";
import { DocList, DocUpload } from "@/components/sfe/documents";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";
export const Route = createFileRoute("/_authenticated/pelatih")({
  loader: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    await context.queryClient.ensureQueryData(coachQuery(me.person.id));
  },
  head: () => pageHead("Profil pelatih"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Coach,
});
function Coach() {
  const { me } = useWorkspace();
  const { data: d } = useSuspenseQuery(coachQuery(me.person.id));
  return (
    <div className="space-y-5">
      <PageHeader
        title="Pelatih & staf tim"
        subtitle="Profil profesional dan tim yang ditugaskan kepada Anda."
      />
      <Panel title="Tim saya">
        {me.team_assignments.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {me.team_assignments.map((t) => (
              <Link
                key={t.id}
                to="/tim/$id"
                params={{ id: t.team_id }}
                className="rounded-xl border p-4"
              >
                <p className="font-bold">{t.team_name}</p>
                <p className="text-sm text-muted-foreground">
                  {t.org_name} · {t.role === "COA" ? "Pelatih" : "Staf tim"}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <Empty title="Belum ada penugasan">
            Terima undangan organisasi, lalu admin organisasi menugaskan Anda ke tim.
          </Empty>
        )}
      </Panel>
      <Panel title="Profil pelatih">
        <RpcForm
          fn="upsert_coach_profile"
          label="Simpan profil pelatih"
          fields={[
            {
              name: "_bio",
              label: "Tentang saya",
              type: "textarea",
              value: d.profile?.bio ?? null,
            },
            {
              name: "_years",
              label: "Pengalaman (tahun)",
              type: "number",
              value: d.profile?.experience_years ?? 0,
              min: 0,
              max: 60,
            },
            {
              name: "_specialization",
              label: "Spesialisasi",
              value: d.profile?.specialization ?? null,
            },
            {
              name: "_claimed_license",
              label: "Lisensi yang dinyatakan",
              value: d.profile?.claimed_license ?? null,
              hint: "Pernyataan Anda, bukan penerbitan atau pengakuan lisensi resmi SFE.",
            },
          ]}
        />
      </Panel>
      <Panel
        title="Dokumen kredensial"
        description="Dokumen privat. Pemeriksaan SFE tidak menggantikan penerbit lisensi resmi."
      >
        <DocList docs={d.docs} />
        <div className="mt-4">
          <DocUpload
            subjectType="coach_credential"
            subjectId={me.person.id}
            docTypes={{
              lisensi_pelatih: "Lisensi pelatih",
              sertifikat: "Sertifikat pelatihan",
              pengalaman: "Bukti pengalaman",
            }}
            withMeta
          />
        </div>
      </Panel>
    </div>
  );
}
