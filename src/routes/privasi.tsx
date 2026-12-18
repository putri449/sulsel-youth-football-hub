import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead } from "@/lib/sfe-data";
export const Route = createFileRoute("/privasi")({
  head: () =>
    pageHead(
      "Pemberitahuan privasi",
      "Tujuan pemrosesan, akses terbatas, dan kendali wali atas data anak di SFE.",
    ),
  component: Privacy,
});
function Privacy() {
  return (
    <main className="mx-auto max-w-3xl p-5 py-10 space-y-6">
      <Link to="/auth" className="text-primary font-semibold">
        ← Masuk ke SFE
      </Link>
      <h1 className="text-3xl font-bold">Pemberitahuan privasi SFE</h1>
      <p className="rounded-xl bg-warning-soft p-4 text-warning text-sm">
        Ringkasan operasional · Draf untuk pengesahan PT. POWER SPORT MANAGEMENT. Masa retensi,
        kontak pengelola data, dasar hukum terperinci, dan prosedur insiden perlu disahkan sebelum
        penggunaan produksi.
      </p>
      <section className="space-y-3">
        <h2 className="font-bold text-xl">Data dan tujuan</h2>
        <p>
          SFE memproses informasi akun dewasa, identitas dasar pemain, hubungan wali, organisasi,
          roster, dokumen yang diunggah, persetujuan, catatan kegiatan, dan audit akses sesuai
          kegiatan pengguna.
        </p>
        <p>
          Persetujuan wali terpisah untuk keanggotaan, komunikasi melalui wali, kompetisi,
          perkembangan, media, dan scouting. Wali dapat melihat riwayat dan menarik persetujuan
          melalui profil anak.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="font-bold text-xl">Siapa yang dapat mengakses</h2>
        <p>
          Data anak privat secara bawaan. Wali melihat anaknya sendiri; pengurus dan pelatih melihat
          data minimum dalam organisasi atau tim yang ditugaskan. Penyelenggara kompetisi menerima
          data minimum pemain yang telah mendapat persetujuan kompetisi.
        </p>
        <p>
          Scouting tidak menyediakan pencarian anak publik. Wali menyetujui setiap akses terbatas.
          Dokumen privat dibuka melalui tautan sementara yang aksesnya dicatat.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="font-bold text-xl">Hak dan kendali</h2>
        <p>
          Melalui halaman Akun & privasi, pengguna dapat mengajukan salinan data, koreksi,
          pembatasan, atau penghapusan. Permintaan ditinjau petugas berwenang; penghapusan tidak
          otomatis karena riwayat, perlindungan anak, dan kewajiban retensi memerlukan penilaian.
        </p>
        <p>
          Penarikan persetujuan keanggotaan menghentikan pemrosesan roster. Penarikan persetujuan
          kompetisi atau scouting membatasi akses turunannya pada pemeriksaan berikutnya. Riwayat
          audit dipertahankan untuk akuntabilitas.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="font-bold text-xl">Koneksi, laporan, dan penggunaan aman</h2>
        <p>
          Data privat tidak disediakan sebagai cache offline. Ekspor tersedia hanya untuk pengguna
          berwenang dan harus dijaga kerahasiaannya oleh penerima. Jangan menaruh identitas atau
          narasi safeguarding pada catatan pertandingan umum; gunakan Bantuan & pelaporan.
        </p>
        <p>
          Alamat kontak pengelola data dan kebijakan retensi belum ditetapkan dalam draf ini.
          Pengelola perlu menyediakan dokumen final sebelum peluncuran operasional.
        </p>
        <Link to="/ketentuan" className="font-semibold text-primary">
          Baca ketentuan layanan →
        </Link>
      </section>
    </main>
  );
}
