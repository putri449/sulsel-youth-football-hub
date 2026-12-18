# Sulsel Youth Football Hub

Bangun aplikasi Sulsel Football Ecosystem (SFE): platform digital terpadu untuk sepakbola usia dini di Sulawesi Selatan, milik dan dikelola PT. POWER SPORT MANAGEMENT. Spesifikasi lengkap ada di ZIP terlampir (sulsel-football-ecosystem master.zip). Isinya ZIP versi v02–v29 yang memuat 41 dokumen unik bernomor 00–40, tanpa konflik antarversi. Jika ada perbedaan, dokumen bernomor lebih tinggi/versi lebih baru menjadi acuan. Rujuk dokumen ini untuk detail field, aturan bisnis, status workflow, dan izin akses, terutama: 08 Product Design Blueprint (navigasi & alur), 13 SRS, 14 RBAC Permission Matrix, 17–19 Logical/Data Dictionary/Physical Data Model, 20 ADR, 21 Database Security/RLS, 22–23 API Security & Endpoint Catalog, 30–33 Application Blueprint, Module Spec, Aggregate/Business Rules, Domain Events. Dokumen 25–29 dan 34–40 (testing, SDLC, DevOps, infrastruktur, integrasi, tata kelola data, privasi, keamanan, BCP/DR, ITSM) menjadi acuan aturan, bukan layar.

## Locked (keputusan user)
- Platform: web responsif / PWA, mobile-first (pilihan user untuk OD-001; native mobile ditolak). Bahasa Indonesia sebagai bahasa utama. Dashboard admin yang kompleks tetap nyaman di desktop.
- Cakupan yang dipilih user: "Foundation + All Modul UI First Mobil".
  - Foundation MVP dibangun berfungsi penuh dengan data nyata di backend:
    - Registrasi/login akun dewasa, satu akun dapat punya banyak peran (katalog 19 peran pada dok. 14: PUB, USER, PAR, PLY, OWN, OADM, COA, TST, EOA, REF, AST, ASV, SCT, SUP, VER, PAD, GOV, FIN, AUD).
    - Organisasi (klub/SSB/akademi/EO/asosiasi): pengajuan, verifikasi oleh Verifier SFE, keanggotaan, undangan staf.
    - Relasi orang tua/wali–anak dan consent per tujuan beserta riwayatnya.
    - Registri pemain dengan ID platform unik, tim, kelompok usia, roster, dan riwayat afiliasi.
    - Profil dasar pelatih dan upload dokumen ke private storage (akses lewat signed URL berumur pendek).
    - Notifikasi, audit log, permintaan privasi, dan alur koreksi data.
    - Isolasi data antar-organisasi lewat RLS, default deny. Data anak privat secara default.
  - Semua modul lain dibuat UI-nya dulu, tampilan mobile, dengan data contoh: kompetisi & event (EO), pendaftaran & eligibility, jadwal & venue, match center, klasemen/bracket, wasit & penugasan, laporan pertandingan, latihan & presensi, perkembangan pemain, scouting terkontrol, dashboard asosiasi & analitik, billing.
- Batasan dari dokumen: tidak ada ranking/leaderboard anak publik, prediksi AI potensi anak, chat bebas dewasa–anak, marketplace transfer pemain, wallet internal, atau penerbitan lisensi resmi tanpa mandat.
- Arah arsitektur dari ADR: PostgreSQL, RLS, private object storage, modular per bounded context, audit append-only.

## Open (builder memutuskan)
Struktur kode, desain visual, navigasi per peran (dok. 08 bagian 6 sebagai acuan), empty/loading/error state, cara pengguna berpindah peran, data contoh untuk modul UI-first, aksesibilitas, dan layout desktop.

Bangun aplikasi nyata yang berfungsi, bukan prototype yang hanya bisa diklik, untuk bagian Foundation. Jalankan setiap alur inti seperti penggunanya (misalnya orang tua mendaftarkan anak ke SSB lalu admin SSB memverifikasi dan memasukkan anak ke roster) dan rancang langkah yang dibutuhkan agar alur itu selesai.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://sulsel-youth-football-hub.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/b4fb00ab-04cc-4132-8ac2-1052cdf0334e).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Database migrations

Setiap migration Drizzle di `drizzle/migrations/` wajib memiliki pasangan SQL identik di
`supabase/migrations/` menggunakan nama timestamp Supabase. Jangan mengubah migration yang
sudah dipublikasikan; tambahkan migration baru.

```sh
bun run db:migration:check
bun run db:migration:test
bun run db:migration:dry-run
bun run db:migration:push
bun run db:function:deploy
```

`db:migration:test` memverifikasi pasangan file dan menjalankan semua migration pada PostgreSQL
Testcontainers. Jalankan dengan Docker Desktop aktif. `db:migration:dry-run` memeriksa daftar
migration remote sebelum penempatan production. `db:migration:push` baru boleh dijalankan setelah
hasil dry-run disetujui.

Untuk email transaksional kritis, set secret SMTP pada Supabase Edge Functions. Nilainya harus
diperoleh dari penyedia SMTP dan tidak boleh disimpan pada `.env` frontend.

```sh
supabase secrets set SMTP_HOST=<smtp-host> SMTP_PORT=587 SMTP_USER=<username> SMTP_PASS=<password> SMTP_FROM=<sender> SMTP_SECURE=false SFE_APP_URL=https://... --remote
bun run db:function:deploy
```

Gunakan `SMTP_PORT=465` dan `SMTP_SECURE=true` untuk koneksi SMTPS implisit. Untuk port 587,
gunakan STARTTLS dengan `SMTP_SECURE=false`.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
