import {
  Trophy,
  ClipboardCheck,
  CalendarDays,
  Activity,
  ChartNoAxesColumn,
  Flag,
  FileText,
  Dumbbell,
  TrendingUp,
  ScanEye,
  Building2,
  Receipt,
  type LucideIcon,
} from "lucide-react";
import type { Me, Workspace } from "@/lib/sfe";

export interface DemoModule {
  slug: string;
  title: string;
  description: string;
  icon: LucideIcon;
  role: string;
  stats: [string, string][];
  columns: string[];
  rows: string[][];
  steps: string[];
  rules: string[];
}
export const MODULES: DemoModule[] = [
  {
    slug: "kompetisi",
    title: "Kompetisi & event",
    description: "Turnamen usia dini, kategori, peserta, dan regulasi.",
    icon: Trophy,
    role: "Penyelenggara / EO",
    stats: [
      ["2", "Event contoh"],
      ["3", "Kategori usia"],
      ["24", "Tim undangan"],
    ],
    columns: ["Event", "Kategori", "Lokasi", "Status"],
    rows: [
      ["Festival Sepakbola Sulsel", "U10 · U12", "Makassar", "Pendaftaran dibuka"],
      ["Piala Pembinaan Gowa", "U14", "Gowa", "Draf"],
      ["Festival SSB Maros", "U10", "Maros", "Perencanaan"],
    ],
    steps: [
      "Buat event",
      "Tetapkan kategori & regulasi",
      "Buka pendaftaran",
      "Operasikan pertandingan",
      "Tutup & evaluasi",
    ],
    rules: [
      "Regulasi dan batas usia harus ditetapkan Football Operations sebelum event berjalan.",
      "EO hanya mengakses event yang menjadi mandatnya.",
      "Perubahan regulasi harus memiliki versi; bukan penerbitan status resmi tanpa mandat.",
    ],
  },
  {
    slug: "pendaftaran",
    title: "Pendaftaran & eligibility",
    description: "Pengajuan tim dan pemeriksaan persyaratan kompetisi.",
    icon: ClipboardCheck,
    role: "Admin organisasi / EO",
    stats: [
      ["4", "Pengajuan contoh"],
      ["2", "Menunggu tinjauan"],
      ["1", "Perlu koreksi"],
    ],
    columns: ["Tim", "Event", "Pemeriksaan", "Status"],
    rows: [
      ["SSB Nusantara U12", "Festival Sulsel", "Dokumen lengkap", "Menunggu tinjauan"],
      ["Akademi Tunas U10", "Festival Sulsel", "Roster belum lengkap", "Perlu koreksi"],
      ["Klub Selatan U12", "Festival Sulsel", "Persyaratan terpenuhi", "Disetujui"],
      ["SSB Bina U10", "Festival Sulsel", "Belum diperiksa", "Draf"],
    ],
    steps: [
      "Pilih event & tim",
      "Snapshot roster",
      "Kirim pendaftaran",
      "Periksa eligibility",
      "Koreksi / keputusan",
    ],
    rules: [
      "Persetujuan kompetisi dan afiliasi harus sesuai tujuan pemrosesan.",
      "Eligibility mengikuti regulasi event, bukan keputusan AI.",
      "Pendaftaran mempertahankan snapshot roster serta alasan keputusan.",
    ],
  },
  {
    slug: "jadwal",
    title: "Jadwal & venue",
    description: "Agenda tim, lapangan, dan pertandingan tanpa benturan.",
    icon: CalendarDays,
    role: "Wali / Tim / EO",
    stats: [
      ["3", "Agenda contoh"],
      ["2", "Venue"],
      ["0", "Konflik contoh"],
    ],
    columns: ["Waktu", "Agenda", "Venue", "Status"],
    rows: [
      [
        "Sabtu · 08.00 WITA",
        "SSB Nusantara vs Akademi Tunas",
        "Lapangan A · Makassar",
        "Terjadwal",
      ],
      ["Sabtu · 10.00 WITA", "Klub Selatan vs SSB Bina", "Lapangan B · Gowa", "Terjadwal"],
      ["Minggu · 07.30 WITA", "Latihan teknik dasar", "Lapangan A · Makassar", "Rencana"],
    ],
    steps: [
      "Tentukan venue",
      "Susun fixture",
      "Periksa benturan",
      "Publikasikan agenda",
      "Catat perubahan",
    ],
    rules: [
      "Perubahan jadwal dan venue dikirim kepada pihak berwenang melalui wali.",
      "Benturan tim, venue, serta perangkat diperiksa sebelum publikasi.",
      "Jadwal contoh ini bukan agenda nyata.",
    ],
  },
  {
    slug: "pertandingan",
    title: "Match center",
    description: "Lineup, kejadian pertandingan, skor, dan status hasil.",
    icon: Activity,
    role: "EO / Perangkat pertandingan",
    stats: [
      ["2–1", "Skor contoh"],
      ["Selesai", "Status laga"],
      ["Menunggu", "Pengesahan hasil"],
    ],
    columns: ["Menit", "Kejadian", "Tim", "Catatan"],
    rows: [
      ["12′", "Gol", "SSB Nusantara", "Pemain A · contoh"],
      ["24′", "Gol", "Akademi Tunas", "Pemain B · contoh"],
      ["38′", "Gol", "SSB Nusantara", "Pemain C · contoh"],
      ["40′", "Akhir pertandingan", "—", "Hasil belum disahkan"],
    ],
    steps: [
      "Konfirmasi lineup",
      "Mulai pertandingan",
      "Catat kejadian",
      "Selesaikan laga",
      "Ajukan pengesahan",
    ],
    rules: [
      "Skor belum disahkan tidak menjadi hasil resmi.",
      "Akses pencatatan hanya untuk perangkat yang ditugaskan.",
      "Kejadian yang dikoreksi tetap memiliki jejak audit.",
    ],
  },
  {
    slug: "klasemen",
    title: "Klasemen & bracket",
    description: "Posisi tim dan bagan kompetisi berdasarkan hasil yang sah.",
    icon: ChartNoAxesColumn,
    role: "Peserta / EO",
    stats: [
      ["4", "Tim contoh"],
      ["Grup A", "Tahap"],
      ["Draf", "Proyeksi contoh"],
    ],
    columns: ["Tim", "Main", "Gol", "Poin"],
    rows: [
      ["SSB Nusantara", "3", "6–2", "7"],
      ["Akademi Tunas", "3", "5–3", "6"],
      ["Klub Selatan", "3", "3–4", "3"],
      ["SSB Bina", "3", "1–6", "1"],
    ],
    steps: [
      "Sahkan hasil",
      "Terapkan regulasi",
      "Hitung klasemen tim",
      "Tentukan bracket",
      "Publikasikan proyeksi",
    ],
    rules: [
      "Ini klasemen tim, bukan ranking atau leaderboard anak.",
      "Tie-breaker mengikuti regulasi yang disetujui untuk event.",
      "Hanya hasil pertandingan yang sah menjadi sumber proyeksi.",
    ],
  },
  {
    slug: "wasit",
    title: "Wasit & penugasan",
    description: "Ketersediaan, penugasan, dan konfirmasi perangkat pertandingan.",
    icon: Flag,
    role: "Wasit / EO",
    stats: [
      ["3", "Penugasan contoh"],
      ["1", "Menunggu konfirmasi"],
      ["2", "Diterima"],
    ],
    columns: ["Perangkat", "Pertandingan", "Peran", "Status"],
    rows: [
      ["Wasit Contoh A", "Nusantara vs Tunas", "Wasit utama", "Diterima"],
      ["Wasit Contoh B", "Nusantara vs Tunas", "Asisten", "Menunggu"],
      ["Wasit Contoh C", "Selatan vs Bina", "Wasit utama", "Diterima"],
    ],
    steps: [
      "Cek ketersediaan",
      "Kirim penugasan",
      "Terima / tolak",
      "Jalankan tugas",
      "Kirim laporan",
    ],
    rules: [
      "Perangkat hanya ditugaskan sesuai mandat dan kualifikasi.",
      "Konflik waktu diperiksa sebelum penugasan.",
      "SFE tidak menerbitkan lisensi resmi wasit tanpa mandat.",
    ],
  },
  {
    slug: "laporan",
    title: "Laporan pertandingan",
    description: "Laporan perangkat, pemeriksaan EO, dan pengesahan hasil.",
    icon: FileText,
    role: "Wasit / EO",
    stats: [
      ["3", "Laporan contoh"],
      ["1", "Diajukan"],
      ["1", "Perlu koreksi"],
    ],
    columns: ["Nomor", "Pertandingan", "Penyusun", "Status"],
    rows: [
      ["LAP-CONTOH-001", "Nusantara vs Tunas", "Wasit Contoh A", "Diajukan"],
      ["LAP-CONTOH-002", "Selatan vs Bina", "Wasit Contoh C", "Perlu koreksi"],
      ["LAP-CONTOH-003", "Tunas vs Selatan", "Wasit Contoh B", "Draf"],
    ],
    steps: ["Isi laporan", "Kirim laporan", "Tinjauan EO", "Koreksi jika perlu", "Sahkan hasil"],
    rules: [
      "Laporan dan hasil pertandingan mempunyai siklus pengesahan terpisah.",
      "Persetujuan hasil hanya dilakukan pejabat event berwenang.",
      "Koreksi setelah pengesahan harus menjaga riwayat keputusan.",
    ],
  },
  {
    slug: "latihan",
    title: "Latihan & presensi",
    description: "Rencana sesi, kehadiran, dan catatan pelatih untuk wali.",
    icon: Dumbbell,
    role: "Pelatih / Wali",
    stats: [
      ["3", "Sesi contoh"],
      ["16", "Peserta contoh"],
      ["Privat", "Akses catatan"],
    ],
    columns: ["Sesi", "Fokus", "Durasi", "Status"],
    rows: [
      ["Sabtu pagi", "Kontrol & passing", "60 menit", "Terjadwal"],
      ["Rabu sore", "Koordinasi & kelincahan", "60 menit", "Rencana"],
      ["Sabtu berikutnya", "Permainan kelompok", "75 menit", "Rencana"],
    ],
    steps: [
      "Rencanakan sesi",
      "Pilih tim",
      "Catat presensi",
      "Catat pembelajaran",
      "Bagikan ke wali",
    ],
    rules: [
      "Catatan memerlukan persetujuan perkembangan yang sesuai.",
      "Pelatih hanya mencatat anggota tim yang ditugaskan.",
      "Komunikasi tentang anak dilakukan melalui wali.",
    ],
  },
  {
    slug: "perkembangan",
    title: "Perkembangan pemain",
    description: "Catatan kualitatif teknik dan pembelajaran, bukan ranking anak.",
    icon: TrendingUp,
    role: "Wali / Pelatih berwenang",
    stats: [
      ["Pemain A", "Identitas contoh"],
      ["4", "Aspek catatan"],
      ["Privat", "Visibilitas"],
    ],
    columns: ["Aspek", "Observasi contoh", "Fokus berikutnya", "Akses"],
    rows: [
      ["Teknik", "Lebih nyaman mengontrol bola", "Latihan sentuhan pertama", "Wali & pelatih"],
      ["Kerja sama", "Mulai berkomunikasi di lapangan", "Permainan berkelompok", "Wali & pelatih"],
      ["Koordinasi", "Menikmati latihan kelincahan", "Variasi gerak sederhana", "Wali & pelatih"],
      ["Kebiasaan", "Datang tepat waktu", "Pertahankan rutinitas", "Wali & pelatih"],
    ],
    steps: [
      "Pastikan persetujuan",
      "Amati latihan",
      "Tulis catatan kualitatif",
      "Tinjau dengan wali",
      "Tetapkan fokus belajar",
    ],
    rules: [
      "Tidak ada ranking anak, penilaian publik, atau prediksi AI potensi.",
      "Catatan hanya terlihat oleh wali dan pelatih yang berwenang.",
      "Fokus pada proses belajar dan kesejahteraan anak.",
    ],
  },
  {
    slug: "scouting",
    title: "Scouting terkontrol",
    description: "Permintaan akses profil terbatas dengan keputusan wali.",
    icon: ScanEye,
    role: "Wali / Pemandu bakat berwenang",
    stats: [
      ["2", "Permintaan contoh"],
      ["1", "Menunggu wali"],
      ["0", "Profil publik"],
    ],
    columns: ["Permintaan", "Pihak", "Tujuan", "Status"],
    rows: [
      ["AKSES-CONTOH-001", "Pemandu Contoh A", "Observasi sesi latihan", "Menunggu wali"],
      ["AKSES-CONTOH-002", "Pemandu Contoh B", "Tinjauan profil terbatas", "Ditolak wali"],
    ],
    steps: [
      "Ajukan tujuan akses",
      "Verifikasi pihak",
      "Keputusan wali",
      "Akses terbatas & kedaluwarsa",
      "Cabut akses",
    ],
    rules: [
      "Persetujuan scouting umum tidak otomatis memberi semua pemandu akses.",
      "Wali menyetujui setiap permintaan, lingkup data, dan masa berlaku.",
      "Tidak ada transfer pemain, marketplace, atau komunikasi bebas dewasa-anak.",
    ],
  },
  {
    slug: "asosiasi",
    title: "Dashboard asosiasi",
    description: "Ringkasan agregat wilayah untuk pembinaan dan tata kelola.",
    icon: Building2,
    role: "Asosiasi / Petugas bermandat",
    stats: [
      ["4", "Wilayah contoh"],
      ["28", "Organisasi contoh"],
      ["64", "Tim contoh"],
    ],
    columns: ["Wilayah", "Organisasi", "Tim", "Sumber"],
    rows: [
      ["Makassar", "12", "30", "Data contoh"],
      ["Gowa", "7", "16", "Data contoh"],
      ["Maros", "5", "10", "Data contoh"],
      ["Takalar", "4", "8", "Data contoh"],
    ],
    steps: [
      "Tetapkan mandat",
      "Pilih wilayah",
      "Tinjau agregat",
      "Analisis cakupan pembinaan",
      "Susun evaluasi",
    ],
    rules: [
      "Analitik berbentuk agregat, bukan daftar identitas atau ranking anak.",
      "Mandat asosiasi menentukan wilayah dan lingkup akses.",
      "Data contoh tidak menggambarkan kondisi nyata Sulawesi Selatan.",
    ],
  },
  {
    slug: "billing",
    title: "Billing",
    description: "Tagihan layanan organisasi dan event; tanpa wallet internal.",
    icon: Receipt,
    role: "Organisasi / Operator keuangan",
    stats: [
      ["2", "Tagihan contoh"],
      ["1", "Menunggu pembayaran"],
      ["Tidak aktif", "Pembayaran online"],
    ],
    columns: ["Tagihan", "Layanan", "Nominal contoh", "Status"],
    rows: [
      ["INV-CONTOH-001", "Pendaftaran event", "Rp300.000", "Menunggu"],
      ["INV-CONTOH-002", "Layanan organisasi", "Rp150.000", "Lunas contoh"],
    ],
    steps: [
      "Tetapkan layanan & tarif",
      "Terbitkan tagihan",
      "Pembayaran penyedia resmi",
      "Rekonsiliasi",
      "Selesaikan tagihan",
    ],
    rules: [
      "Nominal hanya contoh desain, bukan harga PT. POWER SPORT MANAGEMENT.",
      "Tidak ada wallet, transfer pemain, atau pembayaran nyata pada modul ini.",
      "Integrasi pembayaran dan tarif menunggu keputusan bisnis.",
    ],
  },
];

const BROWSE_MODULES = ["kompetisi", "klasemen"];

export function modulesForWorkspace(me: Me, workspace: Workspace): DemoModule[] {
  const allowed = new Set<string>(BROWSE_MODULES);

  switch (workspace.kind) {
    case "wali":
      ["jadwal", "latihan", "perkembangan", "scouting"].forEach((slug) => allowed.add(slug));
      break;
    case "org":
      [
        "pendaftaran",
        "jadwal",
        "pertandingan",
        "wasit",
        "laporan",
        "latihan",
        "scouting",
        "billing",
      ].forEach((slug) => allowed.add(slug));
      break;
    case "pelatih":
      ["jadwal", "pertandingan", "latihan", "perkembangan"].forEach((slug) => allowed.add(slug));
      break;
    case "official":
      ["jadwal", "pertandingan", "wasit", "laporan"].forEach((slug) => allowed.add(slug));
      break;
    case "association":
      allowed.add("asosiasi");
      break;
    case "platform":
      if (me.platform_roles.some((role) => ["AST", "ASV", "PAD", "AUD"].includes(role))) {
        allowed.add("asosiasi");
      }
      if (me.platform_roles.some((role) => ["FIN", "PAD", "AUD"].includes(role))) {
        allowed.add("billing");
      }
      break;
    case "scout":
      allowed.add("scouting");
      break;
    case "verifier":
      break;
  }

  return MODULES.filter((module) => allowed.has(module.slug));
}
