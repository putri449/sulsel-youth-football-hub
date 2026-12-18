import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { profileQuery, childrenQuery, pageHead } from "@/lib/sfe-data";
import { ROLE_NAMES, REGENCIES, PRIVACY_TYPES, heldRoles, fmtDateTime } from "@/lib/sfe";
import { useWorkspace } from "@/components/sfe/shell";
import { RpcForm } from "@/components/sfe/forms";
import { PageHeader, Panel, StatusPill, Pill, Empty } from "@/components/sfe/ui";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";
export const Route = createFileRoute("/_authenticated/profil")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(profileQuery),
      context.queryClient.ensureQueryData(childrenQuery()),
    ]);
  },
  head: () => pageHead("Akun & privasi"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Profile,
});
function Profile() {
  const { me } = useWorkspace();
  const { data: d } = useSuspenseQuery(profileQuery);
  const { data: children } = useSuspenseQuery(childrenQuery());
  return (
    <div className="space-y-5">
      <PageHeader title="Akun & privasi" subtitle={me.person.email ?? ""} />
      <Panel title="Profil akun dewasa">
        <RpcForm
          fn="update_my_profile"
          fields={[
            {
              name: "_full_name",
              label: "Nama lengkap",
              value: me.person.full_name,
              required: true,
            },
            { name: "_phone", label: "Nomor telepon", value: me.person.phone },
            {
              name: "_birth_date",
              label: "Tanggal lahir",
              type: "date",
              value: me.person.birth_date,
              hint: "Akun hanya untuk usia 18 tahun ke atas.",
            },
            {
              name: "_regency",
              label: "Kabupaten/Kota",
              value: me.person.regency,
              options: { "": "Belum diisi", ...Object.fromEntries(REGENCIES.map((r) => [r, r])) },
            },
          ]}
        />
      </Panel>
      <Panel title="Peran akun">
        <div className="flex flex-wrap gap-2">
          {heldRoles(me).map((r) => (
            <Pill key={r} tone="info">
              {ROLE_NAMES[r]}
            </Pill>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Gunakan pilihan Peran aktif untuk berpindah ruang kerja. Hak akses tetap diperiksa pada
          setiap tindakan.
        </p>
      </Panel>
      <Panel
        title="Permintaan privasi"
        description="Ajukan akses, koreksi, pembatasan, atau penghapusan data untuk diri sendiri atau anak yang Anda wakili."
      >
        <RpcForm
          fn="create_privacy_request"
          label="Kirim permintaan privasi"
          fields={[
            {
              name: "_subject",
              label: "Subjek data",
              options: {
                [me.person.id]: "Diri saya",
                ...Object.fromEntries(
                  children.map((c) => [
                    c.relationship.player_person_id,
                    c.person?.full_name ?? "Anak",
                  ]),
                ),
              },
            },
            { name: "_type", label: "Jenis permintaan", options: PRIVACY_TYPES },
            { name: "_description", label: "Rincian permintaan", type: "textarea", required: true },
          ]}
        />
        <div className="mt-4 space-y-3">
          {d.privacy
            .filter((p) => p.requester_person_id === me.person.id)
            .map((p) => (
              <div key={p.id} className="rounded-xl border p-3">
                <div className="flex flex-wrap justify-between gap-2">
                  <p className="font-bold">{p.case_number}</p>
                  <StatusPill status={p.status} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {PRIVACY_TYPES[p.request_type]} · {p.description}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Batas penanganan {fmtDateTime(p.due_at)}
                </p>
                {p.resolution ? <p className="mt-2 text-sm">Hasil: {p.resolution}</p> : null}
              </div>
            ))}
        </div>
      </Panel>
      <Panel
        title="Aktivitas akun"
        description="50 catatan terbaru yang boleh Anda lihat; catatan audit tidak dapat diubah."
      >
        {d.audit.length ? (
          d.audit.map((a) => (
            <div key={a.id} className="border-b py-3 text-sm">
              <p className="font-semibold">{a.action}</p>
              <p className="text-xs text-muted-foreground">
                {fmtDateTime(a.created_at)} · {a.actor_name ?? "Sistem"}
              </p>
            </div>
          ))
        ) : (
          <Empty title="Belum ada catatan" />
        )}
      </Panel>
      <Panel title="Lainnya">
        <div className="grid gap-3 sm:grid-cols-3">
          <Link to="/organisasi" className="rounded-xl border p-4 font-semibold text-primary">
            Organisasi
          </Link>
          <Link to="/modul" className="rounded-xl border p-4 font-semibold text-primary">
            Semua modul
          </Link>
          <Link to="/bantuan" className="rounded-xl border p-4 font-semibold text-primary">
            Bantuan & pelaporan
          </Link>
        </div>
      </Panel>
    </div>
  );
}
