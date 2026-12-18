import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { reportsQuery, pageHead } from "@/lib/sfe-data";
import { useWorkspace } from "@/components/sfe/shell";
import { RpcForm } from "@/components/sfe/forms";
import { PageHeader, Panel, StatusPill } from "@/components/sfe/ui";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";
export const Route = createFileRoute("/_authenticated/bantuan")({
  loader: ({ context }) => context.queryClient.ensureQueryData(reportsQuery),
  head: () => pageHead("Bantuan & pelaporan"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Help,
});
function Help() {
  const { me } = useWorkspace();
  const { data: reports } = useSuspenseQuery(reportsQuery);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Bantuan & pelaporan"
        subtitle="Ekosistem sepakbola yang aman untuk semua anak."
      />
      <Panel title="Cara memulai">
        <div className="space-y-3">
          {[
            [
              "1. Buat profil anak",
              "Tambahkan identitas anak di menu Anak. Profil tidak dapat dilihat publik.",
            ],
            [
              "2. Persetujuan & bukti wali",
              "Atur tujuan persetujuan satu per satu dan unggah bukti hubungan wali.",
            ],
            [
              "3. Bergabung dengan SSB",
              "Buka organisasi terverifikasi dan kirim pengajuan anak. Admin organisasi menerima afiliasi.",
            ],
            [
              "4. Masuk roster",
              "Setelah hubungan wali terverifikasi, admin memasukkan pemain ke tim sesuai kelompok usia.",
            ],
          ].map(([title, text]) => (
            <div key={title} className="rounded-xl bg-muted/50 p-4">
              <h2 className="font-bold">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </Panel>
      <Panel title="Dokumen layanan">
        <div className="flex flex-wrap gap-4 text-sm font-semibold text-primary">
          <Link to="/ketentuan">Ketentuan layanan</Link>
          <Link to="/privasi">Pemberitahuan privasi</Link>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Ringkasan operasional; pengesahan dokumen hukum masih menunggu pengelola.
        </p>
      </Panel>
      <Panel title="Perlindungan anak & data">
        <p className="text-sm leading-relaxed text-muted-foreground">
          Data anak privat secara default. SFE tidak menyediakan ranking anak publik, prediksi AI
          potensi anak, chat bebas dewasa–anak, transfer pemain, atau wallet internal. Dokumen
          diakses lewat tautan privat yang berlaku singkat. Persetujuan dapat ditarik dari profil
          anak.
        </p>
      </Panel>
      <Panel
        title="Laporkan masalah safeguarding"
        description="Jangan memasukkan data sensitif yang tidak diperlukan. Laporan dibatasi untuk pelapor dan petugas berwenang."
      >
        <p className="mb-4 rounded-xl bg-warning-soft p-3 text-sm text-warning">
          Layanan ini bukan layanan darurat. Jika ada bahaya langsung, hubungi layanan darurat atau
          pihak berwenang setempat.
        </p>
        <RpcForm
          fn="create_safeguarding_report"
          fixed={{ _org: null }}
          label="Kirim laporan privat"
          fields={[
            {
              name: "_category",
              label: "Kategori laporan",
              options: {
                keselamatan_anak: "Keselamatan anak",
                perundungan: "Perundungan",
                konten: "Konten tidak sesuai",
                perilaku_dewasa: "Perilaku dewasa tidak pantas",
                lainnya: "Lainnya",
              },
            },
            { name: "_description", label: "Rincian kejadian", type: "textarea", required: true },
          ]}
        />
      </Panel>
      <Panel title="Status laporan yang dapat Anda lihat">
        {reports.map((r) => (
          <div key={r.id} className="flex flex-wrap justify-between gap-2 border-b py-3">
            <p className="font-semibold">{r.case_number}</p>
            <StatusPill status={r.status} />
          </div>
        ))}
        {!reports.length ? (
          <p className="text-sm text-muted-foreground">Belum ada laporan.</p>
        ) : null}
      </Panel>
      <p className="text-center text-xs text-muted-foreground">SFE · PT. POWER SPORT MANAGEMENT</p>
    </div>
  );
}
