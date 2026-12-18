import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead } from "@/lib/sfe-data";
export const Route = createFileRoute("/ketentuan")({
  head: () =>
    pageHead(
      "Ketentuan layanan",
      "Ringkasan ketentuan operasional SFE untuk akun dewasa, organisasi, dan perlindungan anak.",
    ),
  component: Terms,
});
function Terms() {
  return (
    <main className="mx-auto max-w-3xl p-5 py-10 space-y-6">
      <Link to="/auth" className="text-primary font-semibold">
        ← Masuk ke SFE
      </Link>
      <h1 className="text-3xl font-bold">Ketentuan layanan SFE</h1>
      <p className="rounded-xl bg-warning-soft p-4 text-warning text-sm">
        Ringkasan operasional · Draf untuk pengesahan PT. POWER SPORT MANAGEMENT. Bukan pernyataan
        bahwa dokumen hukum sudah disahkan.
      </p>
      <p>
        Sulsel Football Ecosystem dimiliki dan dikelola PT. POWER SPORT MANAGEMENT untuk mendukung
        sepakbola usia dini di Sulawesi Selatan.
      </p>
      <section className="space-y-3">
        <h2 className="font-bold text-xl">Akun dan kewenangan</h2>
        <p>
          Akun digunakan oleh orang dewasa. Anak tidak memiliki akun masuk sendiri. Wali bertanggung
          jawab memberikan informasi yang benar dan bukti hubungan; pengurus hanya bertindak untuk
          organisasi dan tim dalam kewenangannya.
        </p>
        <p>
          Satu akun dapat memiliki beberapa peran. Peran petugas diberikan melalui mandat, bukan
          melalui pengubahan profil pengguna.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="font-bold text-xl">Aktivitas sepakbola</h2>
        <p>
          Penyelenggara menetapkan regulasi, tanggal batas usia, kategori, biaya, dan aturan event
          sebelum publikasi. Penugasan perangkat harus diterima; laporan dan hasil pertandingan
          memiliki pengesahan terpisah.
        </p>
        <p>
          Pencatatan lisensi atau pemeriksaan dokumen SFE tidak menggantikan penerbit lisensi resmi.
          Tagihan dapat direkonsiliasi manual; aplikasi tidak menyediakan wallet internal.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="font-bold text-xl">Perlindungan anak</h2>
        <p>
          Dilarang menggunakan SFE untuk ranking anak publik, prediksi AI potensi anak, chat bebas
          dewasa–anak, atau pasar transfer pemain. Akses scouting dibatasi tujuan, waktu, dan
          keputusan wali per permintaan.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="font-bold text-xl">Bantuan dan kebijakan</h2>
        <p>
          Pengguna yang sudah masuk dapat mengajukan koreksi, permintaan privasi, dan laporan
          safeguarding melalui Akun atau Bantuan. Ketentuan retensi, sengketa, kontak hukum, dan
          penanganan insiden menunggu dokumen yang disahkan pengelola.
        </p>
        <Link to="/privasi" className="font-semibold text-primary">
          Baca pemberitahuan privasi →
        </Link>
      </section>
    </main>
  );
}
