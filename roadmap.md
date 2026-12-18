# Roadmap SFE

## Selesai untuk cakupan Foundation + All Modul UI First Mobile
- Halaman Foundation: beranda, anak/detail, organisasi/detail, tim/roster, pelatih, notifikasi, akun/privasi, verifikasi, platform, bantuan.
- Data nyata Lovable Cloud: profil anak dan ID unik, consent per tujuan/riwayat, bukti wali privat, verifikasi terpisah, pengajuan afiliasi, penerimaan pemain, tim, roster, undangan/penugasan staf, profil/kredensial pelatih, notifikasi, koreksi identitas, privasi, safeguarding, audit hanya-baca.
- Pemulihan bukti wali ditolak: unggah baru dan ajukan ulang tanpa membuka akses untuk hubungan dicabut/disengketakan.
- Dua akun uji menjalankan alur wali → organisasi → verifikasi → penerimaan → roster → penarikan consent; undangan staf, akses pelatih, koreksi, privasi, safeguarding juga diuji.
- Semua 12 modul UI-first berlabel data contoh: kompetisi, pendaftaran, jadwal, pertandingan, klasemen, wasit, laporan, latihan, perkembangan, scouting, asosiasi, billing; rincian dan alur/aturan dapat dibuka.
- Pemeriksaan ponsel 390px: seluruh halaman utama dan modul tanpa lebar berlebih; navigasi peran, notifikasi, akses petugas, pengalihan pengguna belum masuk diuji.
- 27 tes otomatis lulus (19 unit/navigasi, 8 integrasi data nyata memakai akun sementara). Tes integrasi hanya dijalankan saat sesi uji dan ID data uji tersedia.
- Memori ketentuan pengguna dan aturan arsitektur tersimpan.
- Tim uji diarsipkan, organisasi fiktif ditangguhkan, peran petugas uji dicabut; riwayat audit dipertahankan.

## Menunggu keputusan / tindakan pengguna sebelum pilot nyata
- Admin pertama masuk menggunakan ahlamzulfadlirahmani03@gmail.com untuk mengklaim undangan PAD dan VER. Akun pribadi tersebut belum digunakan untuk pengujian.
- Pengesahan aturan kelompok usia/cutoff pilot oleh Football Operations; Foundation saat ini memakai referensi U8–U17 dan usia berdasarkan tahun musim yang sudah ada.
- Pengesahan kebijakan notice consent, retensi, dan penanganan privasi sebelum operasional nyata. UI tidak menyatakan sertifikasi kepatuhan hukum.
- Penggunaan offline penuh belum dijanjikan; manifest PWA tersedia, tetapi data privat tidak disimpan ke cache offline.
- Modul UI-first tidak menulis data operasional. Harga billing adalah contoh, pembayaran belum terhubung, dan tidak ada wallet internal.
- Publikasi aplikasi belum dilakukan.
