import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { UserRound, Plus, ArrowRight } from "lucide-react";
import { childrenQuery, pageHead, pageSearch } from "@/lib/sfe-data";
import { REGENCIES, RELATIONS, POSITIONS, fmtDate } from "@/lib/sfe";
import { PageHeader, Panel, Empty, StatusPill } from "@/components/sfe/ui";
import { RpcForm } from "@/components/sfe/forms";
import { Button } from "@/components/ui/button";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";
import { DocUpload } from "@/components/sfe/documents";
export const Route = createFileRoute("/_authenticated/anak/")({
  validateSearch: pageSearch,
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(childrenQuery(deps.page)),
  head: () => pageHead("Anak"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Anak,
});
function Anak() {
  const { page = 1 } = Route.useSearch();
  const { data } = useSuspenseQuery(childrenQuery(page));
  const [add, setAdd] = useState(false);
  const nav = useNavigate();
  return (
    <div className="space-y-5">
      <PageHeader
        title="Anak saya"
        subtitle="Profil privat yang Anda kelola sebagai orang tua atau wali."
        action={
          <Button onClick={() => setAdd(!add)}>
            <Plus /> Tambah anak
          </Button>
        }
      />
      {add ? (
        <Panel
          title="Profil pemain baru"
          description="Untuk anak usia 4–17 tahun. Tidak membuat akun login anak."
        >
          <RpcForm
            fn="create_child_profile"
            label="Buat profil anak"
            onSuccess={(id) => {
              if (typeof id === "string") void nav({ to: "/anak/$id", params: { id } });
            }}
            fields={[
              { name: "_full_name", label: "Nama lengkap anak", required: true },
              { name: "_birth_date", label: "Tanggal lahir anak", type: "date", required: true },
              {
                name: "_gender",
                label: "Jenis kelamin",
                options: { L: "Laki-laki", P: "Perempuan" },
              },
              {
                name: "_regency",
                label: "Kabupaten/Kota",
                options: Object.fromEntries(REGENCIES.map((r) => [r, r])),
              },
              { name: "_relation_type", label: "Hubungan Anda", options: RELATIONS },
              {
                name: "_position",
                label: "Posisi",
                options: { "": "Belum ditentukan", ...POSITIONS },
              },
              {
                name: "_dominant_foot",
                label: "Kaki dominan",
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
      ) : null}
      {data.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {data.map((c) =>
            c.relationship.status === "rejected" ? (
              <Panel key={c.relationship.id} title="Bukti hubungan wali ditolak">
                <StatusPill status={c.relationship.status} />
                <p className="my-3 text-sm text-muted-foreground">
                  {c.relationship.review_note ??
                    "Unggah bukti baru agar hubungan wali dapat diperiksa ulang."}
                </p>
                <p className="mb-3 text-xs text-muted-foreground">
                  Data anak tetap dibatasi sampai pengajuan ulang dikirim. Keputusan sebelumnya
                  tetap tersimpan.
                </p>
                <DocUpload
                  subjectType="guardian_relationship"
                  subjectId={c.relationship.id}
                  docTypes={{
                    kartu_keluarga: "Kartu keluarga",
                    akta_kelahiran: "Akta kelahiran",
                    bukti_perwalian: "Bukti perwalian",
                  }}
                  cta="Kirim bukti baru"
                />
              </Panel>
            ) : (
              <Link
                key={c.relationship.id}
                to="/anak/$id"
                params={{ id: c.relationship.player_person_id }}
                className="rounded-2xl border bg-card p-5 shadow-card hover:border-primary"
              >
                <div className="flex items-center gap-3">
                  <div className="grid size-12 place-items-center rounded-xl bg-primary/10 text-primary">
                    <UserRound />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate font-bold">
                      {c.person?.full_name ?? "Profil tidak tersedia"}
                    </h2>
                    <p className="font-mono text-xs text-muted-foreground">
                      {c.profile?.football_id ?? "—"}
                    </p>
                  </div>
                </div>
                <p className="my-4 text-sm text-muted-foreground">
                  {fmtDate(c.person?.birth_date)} · {c.person?.regency ?? "Wilayah belum diisi"}
                </p>
                <div className="flex items-center justify-between">
                  <StatusPill status={c.relationship.status} />
                  <ArrowRight className="size-4 text-primary" />
                </div>
              </Link>
            ),
          )}
        </div>
      ) : (
        <Empty title="Belum ada profil anak">
          Tambahkan anak untuk mengatur persetujuan dan mengajukan ke SSB.
        </Empty>
      )}
      <div className="flex justify-between">
        <Button asChild variant="outline" disabled={page <= 1}>
          <Link to="/anak" search={{ page: Math.max(1, page - 1) }}>
            Sebelumnya
          </Link>
        </Button>
        <span className="text-sm text-muted-foreground">Halaman {page}</span>
        <Button asChild variant="outline" disabled={data.length < 30}>
          <Link to="/anak" search={{ page: page + 1 }}>
            Berikutnya
          </Link>
        </Button>
      </div>
    </div>
  );
}
