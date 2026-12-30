# Fitur dan Flow Kindawn

Status: ringkasan perencanaan per 30 Desember 2026. Sumber utama: `specs/001-kindawn-mvp/spec.md`, `plan.md`, `tasks.md`, `data-model.md`, `contracts/`, dan `docs/MONETIZATION.md`. Jika ada perbedaan, spec dan kontrak yang berlaku.

## 1. Tahapan Rilis

| Tahap | Isi | User story | Task | Catatan |
|---|---|---|---|---|
| Fondasi | Setup project, database, sync, auth, onboarding, shell aplikasi, token desain | Fondasi | T001-T028 | Wajib selesai sebelum semua fitur |
| MVP (pertama bisa dipakai keluarga) | Catat harian offline dua ketuk, mode malam, ruang keluarga bersama, undangan, sinkronisasi | US1 + US2 (P1) | T029-T051 | Belum ada iklan; sudah bisa dipakai sehari-hari |
| Cakupan rilis v1.0 | Pengingat, pertumbuhan WHO, momen CDC, kendali data, lalu iklan | US1-US6 + US7 | T052-T096 | Iklan masuk di fase 9; premium dan sosial belum |
| Polish dan rilis | Performa, aksesibilitas, keamanan, review konten, kepatuhan toko, regresi, build produksi | Lintas fitur | T104-T112 | Setelah semua fitur launch lulus |
| Pasca-rilis | Stok ASI, Premium "Kindawn Plus", berbagi ala sosial media, backlog | US8 + spec terpisah | T097-T103 | Tidak menghambat rilis v1.0 |

Jumlah saat ini: 8 user story, 75 functional requirements, 14 success criteria, 112 task dalam 11 fase.

## 2. Daftar Fitur

| Fitur | Story | Prioritas | Rilis | Inti perilaku | Task |
|---|---|---|---|---|---|
| Catat harian dan mode malam | US1 | P1 | MVP | Menyusui, botol ASI/formula, pompa, popok, tidur; offline; Undo; timer tahan app kill; mode malam tombol besar | T029-T040 |
| Ruang keluarga bersama | US2 | P1 | MVP | Owner dan pengasuh, undangan sekali pakai, sinkronisasi, peran, pencabutan akses dan hapus data lokal | T041-T051 |
| Pengingat menyesuaikan | US3 | P2 | v1.0 | Pengingat pompa, jadwal susu (jam tetap atau jeda), obat/vitamin; notifikasi lokal; antrean maksimal 60 | T052-T061 |
| Pertumbuhan WHO | US4 | P2 | v1.0 | Berat, panjang, lingkar kepala; kurva WHO 0-36 bulan; posisi netral; sumber dan tabel | T062-T070 |
| Momen dan linimasa pertama | US5 | P2 | v1.0 | Checklist CDC sesuai usia; centang; catatan; satu foto privat; linimasa dan filter | T071-T080 |
| Kendali data dan transparansi | US6 | P2 | v1.0 | Ekspor arsip, hapus ruang/akun, sign-out wipe, sumber & metode, privasi | T081-T087 |
| Iklan non-personal | US7 | P2 | v1.0 | AdMob + UMP; dua penempatan; consent; tanpa data anak; bebas iklan di mode malam dan layar sensitif | T088-T096 |
| Stok ASI | US8 | P3 | Pasca-rilis | Stok kulkas/freezer, saran pakai dulu, alur thaw, larangan refreeze, pengingat thaw | T097-T103 |
| Kindawn Plus (Premium) | Belum ada spec | Pasca-rilis | Pasca-rilis | Menghapus iklan dan menambah fitur non-inti; satu langganan per ruang; billing terpisah | Spec baru |
| Berbagi ala sosial media | Belum ada spec | Pasca-rilis | Pasca-rilis | Momen terpilih, lingkaran, reaksi/komentar, profil anak dikelola orang tua; opt-in dan moderasi | Spec baru |

## 3. Peta Navigasi

```text
(auth)        sign-in -> verify-email
(onboarding)  profil + konfirmasi dewasa 18+ -> buat ruang keluarga -> data anak -> siap
(tabs)        Hari Ini | Tumbuh | Momen | Lainnya
Sheets/rute   log/bottle, log/nursing, log/pump, log/diaper, log/sleep
              reminders/index, reminders/edit
              growth/add, milestones/[key]
              family/index, family/invite, invite/redeem
              settings/index, settings/data, settings/ads, settings/sources
              stash/index, stash/add (pasca-rilis)
```

Tidak ada menu navigasi ke fitur yang belum ada. Tab Lainnya hanya menautkan layar yang benar-benar tersedia; bagian "Untuk Orang Tua" baru muncul saat iklan dikerjakan di fase 9.

## 4. Flow Onboarding dan Akun

1. Pengguna membuka aplikasi, melihat layar masuk, dan mengonfirmasi bahwa ia dewasa (18+) serta membaca ringkasan privasi.
2. Masuk dengan Sign in with Apple, Google, atau kode sekali pakai lewat email.
3. Mengisi nama tampilan.
4. Membuat ruang keluarga (otomatis menjadi owner).
5. Menambah anak: nama, tanggal lahir, jenis kelamin untuk kurva pertumbuhan WHO, tanggal perkiraan lahir (opsional, untuk usia terkoreksi tonggak), dan zona waktu.
6. Masuk ke layar Hari Ini. Setelah titik ini, semua fitur harian bekerja offline; sesi yang perlu diperbarui menunggu koneksi tanpa menghalangi pencatatan.

Aturan: akun hanya untuk orang dewasa; anak tidak punya akun. Tidak ada mode tamu di v1. Tidak ada iklan atau permintaan consent iklan selama onboarding dan login.

## 5. Flow Catat Harian dan Mode Malam (US1)

### 5.1 Layar Hari Ini

- Menampilkan anak aktif, ringkasan terakhir (susu, pompa, popok, tidur), banner tidur aktif, tombol aksi cepat, dan linimasa hari itu.
- Linimasa dikelompokkan per hari kalender perangkat, menampilkan penulis catatan (untuk ruang bersama) dan status sinkronisasi.

### 5.2 Jalur catat

```text
Hari Ini -> tombol aksi cepat
  Botol       -> 1 ketuk mencatat volume/jenis terakhir (default sekarang) + Undo
                 atau buka sheet: preset volume, stepper, toggle ASI/formula, keypad opsional
  Menyusui    -> mulai timer -> ganti sisi 1 ketuk -> selesai/discard; durasi kiri dan kanan tersimpan
  Pompa       -> timer atau isi volume kiri/kanan + durasi opsional; "Simpan ke stok" saat US8 ada
  Popok       -> 1 ketuk basah/kotor/campur + Undo; sheet untuk catatan dan ubah waktu
  Tidur       -> 1 ketuk mulai/selesai; tidur aktif dibagi ke seluruh ruang; koreksi manual
```

- Jalur umum maksimal dua ketuk, tanpa keyboard. Semua simpan menampilkan konfirmasi dengan Undo minimal 5 detik; tidak ada dialog konfirmasi untuk pencatatan rutin.
- Catatan tersimpan ke SQLite lokal lebih dulu. UI berubah seketika; PowerSync mengantrekan sinkronisasi. Tidak ada error yang menghalangi simpan saat offline.
- Timer menyusui dan pompa disimpan di tabel lokal, jadi tetap berjalan walau aplikasi ditutup atau ponsel restart. Timer tidur aktif disimpan sebagai catatan bersama.
- Edit dan hapus memakai soft delete; Undo mengembalikan catatan dan membatalkan atau membalik antrean sinkronisasi.

### 5.3 Mode malam

- Tema gelap rendah silau dengan target utama minimal 64 pt di ponsel, konten sekunder dikurangi, tetap menampilkan ringkasan terakhir dan semua aksi catat.
- Tidak ada iklan di mode malam. Beralih ke mode malam langsung melepas slot iklan.
- Mode terang, mode gelap mengikuti sistem, dan mode malam bisa dipilih; preferensi disimpan per perangkat.

## 6. Flow Ruang Keluarga Bersama (US2)

### 6.1 Undang dan gabung

```text
Owner: Lainnya -> Keluarga -> Undang pengasuh
  -> sistem membuat kode sekali pakai (kedaluwarsa maksimal 24 jam, di-hash, dibatasi lajunya)
  -> kode tampil sekali + tombol bagikan (share sheet)
Pengasuh: install -> sign in -> masukkan kode (atau buka deep link kindawn://invite?code=...)
  -> validasi -> bergabung sebagai caregiver -> melihat anak dan catatan ruang
```

Jika kode tidak valid, kedaluwarsa, sudah dipakai, sudah menjadi anggota, atau terlalu banyak percobaan, pesan yang muncul netral dan tidak membocorkan apakah kode pernah ada.

### 6.2 Peran dan izin

| Aksi | Owner | Caregiver |
|---|---|---|
| Melihat semua catatan, pertumbuhan, momen, stok | Ya | Ya |
| Menambah/mengedit catatan harian, pengukuran, momen, stok | Ya | Ya |
| Mengelola anak (tambah/ubah/hapus) | Ya | Tidak |
| Membuat/mencabut undangan, mengeluarkan anggota | Ya | Tidak |
| Mengalihkan kepemilikan | Ya | Tidak |
| Menghapus ruang | Ya | Tidak |
| Keluar dari ruang | Harus alihkan kepemilikan atau hapus ruang dulu | Ya |

### 6.3 Sinkronisasi dan konflik

```text
Perangkat A mencatat -> SQLite lokal + antrean upload
  -> server Supabase (RLS) menerima perubahan
  -> PowerSync mengirim ke Perangkat B (target terlihat < 5 detik saat online)
Perangkat B offline -> mencatat -> antrean tersimpan -> sinkron saat online kembali
```

- Catatan baru dari dua perangkat tidak bertabrakan karena ID dibuat di klien (UUIDv7).
- Dua orang mengedit field berbeda pada catatan yang sama: kedua perubahan bertahan.
- Dua orang mengedit field yang sama: perubahan yang diterima server belakangan menang, semua perangkat menyatu.
- Hapus memakai soft delete agar penghapusan ikut tersinkron.
- Kegagalan sinkron yang tidak bisa diulang disimpan lokal dan ditampilkan sebagai masalah sinkron, tidak dibuang diam-diam.

### 6.4 Mencabut anggota

```text
Owner mengeluarkan caregiver -> akses server langsung ditolak
Perangkat caregiver saat online berikutnya:
  panggil get_my_space_ids -> bandingkan dengan ruang lokal
  -> batalkan & hapus pengingat lokal ruang itu
  -> hapus antrean upload dan cache foto ruang itu
  -> hapus baris lokal ruang itu
  -> tampilkan layar "Akses ruang keluarga berakhir"
```

Hapus akun caregiver: keanggotaan dan kredensial hilang; catatan yang pernah dibuat tetap menjadi milik ruang anak dengan atribusi "Anggota yang keluar". Owner tidak bisa menghapus akun selama masih memiliki ruang dengan anggota lain.

## 7. Flow Pengingat (US3)

1. Pengguna membuka daftar pengingat, memilih jenis: interval pompa, jeda susu, susu jam tetap, atau obat/vitamin.
2. Saat menyimpan pengingat aktif pertama, aplikasi menampilkan penjelasan, lalu meminta izin notifikasi sistem. Jika ditolak, pengingat tetap tersimpan dan aplikasi menunjukkan cara mengaktifkan izin.
3. Perencana pengingat menghitung kejadian berikutnya:
   - Pompa: waktu selesai (atau mulai) sesi pompa terakhir + interval.
   - Jeda susu: waktu selesai (atau waktu catat) pemberian susu terakhir + jeda.
   - Jam tetap: jam lokal di zona waktu perangkat, tetap sama saat zona waktu berubah.
   - Obat/vitamin: label dari pengguna + jam tetap + hari opsional; aplikasi tidak pernah menyarankan dosis.
4. Perencana mengambil maksimal 60 notifikasi terdekat, menjadwalkan satu per satu, dan membangun ulang antrean saat aplikasi dibuka, kembali ke foreground, pengingat berubah, catatan terkait berubah, izin diberikan, atau tanggal/zona waktu berubah. Tugas latar hanya membantu mengisi ulang, bukan jaminan utama.
5. Notifikasi berisi teks generik tanpa nama anak, volume, atau dosis. Aksi yang tersedia: "Tunda 10 menit", "Catat" (membuka lembar catat), dan "Tandai selesai" (khusus obat, hanya menutup pengingat).
6. Pengingat hanya ada di perangkat itu, tidak disinkronkan ke pasangan. Saat anggota dikeluarkan, pengingat ruang itu dibatalkan dan dihapus.

## 8. Flow Pertumbuhan (US4)

```text
Tab Tumbuh -> pilih anak -> pilih indikator (Berat | Panjang | Lingkar kepala)
  -> Tambah pengukuran: tanggal, kg/cm, bisa hanya salah satu, catatan
  -> validasi: tidak boleh tanggal masa depan atau sebelum lahir
  -> simpan -> grafik WHO 0-36 bulan (sesuai jenis kelamin) + 5 kurva persentil
  -> ringkasan posisi netral + tabel pengukuran + sumber WHO
```

- Kurva: persentil 3, 15, 50, 85, 97; titik anak dan garis anak. Tidak ada warna merah/kuning/hijau, tidak ada label "normal", "terlambat", "stunting", atau diagnosis.
- Nilai di luar rentang tervalidasi ditampilkan sebagai "Di luar rentang grafik" dengan nilai mentah tetap terlihat, tanpa ekstrapolasi.
- Anak 36 bulan atau lebih tetap bisa melihat riwayat dan tabel; grafik berhenti di 36 bulan dengan catatan netral.
- Usia terkoreksi tidak diterapkan ke grafik pertumbuhan di v1; halaman sumber menyarankan diskusi dengan tenaga kesehatan.
- Tabel dan ringkasan teks menjadi alternatif grafik untuk pembaca layar; warna bukan satu-satunya pembeda kurva.
- Semua data WHO dibundel, berversi, dan diuji terhadap nilai referensi resmi sebelum rilis.

## 9. Flow Momen dan Linimasa Pertama (US5)

```text
Tab Momen -> checklist yang disarankan untuk usia anak
  (usia di antara dua checklist -> pakai yang lebih muda;
   lahir > 3 minggu sebelum HPL -> usia terkoreksi dengan label "Usia terkoreksi" dan opsi usia lahir;
   < 2 bulan -> pratinjau checklist 2 bulan; >= 36 bulan -> checklist 36 bulan + catatan)
  -> pengguna bisa melihat semua checklist lain
  -> centang tonggak -> tanggal (default hari ini, boleh mundur) + catatan + foto opsional
  -> simpan -> muncul di linimasa "Momen"
```

- Satu anak hanya punya satu pencapaian aktif per tonggak; menghapus memberi Undo dan membolehkan centang ulang.
- Foto: pilih dari galeri -> perkecil sisi terpanjang maksimal 1600 px -> encode ulang JPEG 0.8 (menghapus EXIF/GPS) -> simpan file privat -> antre upload.
- Saat offline: pencapaian langsung tampil dengan indikator foto tertunda. Saat online: foto diunggah ke bucket privat, lalu perangkat lain di ruang melihatnya. URL bertanda tangan berlaku 10 menit dan tidak disimpan di database atau log.
- Linimasa menampilkan tonggak terbaru lebih dulu, tanggal, usia saat itu, foto, catatan, penulis, dan filter kategori (sosial/emosional, bahasa, kognitif, gerak).
- Copy wajib: "sebagian besar anak (75% atau lebih) melakukan ini pada usia sekitar ...", "bukan alat skrining", dan arahan berbicara dengan tenaga kesehatan. Tidak ada label "terlambat" atau skor risiko.
- Sumber: checklist CDC "Learn the Signs. Act Early."; terjemahan Indonesia wajib ditinjau manusia. Selama belum ada peninjau, teks kesehatan tampil dalam bahasa sumber dengan label atau ditahan dari rilis.

## 10. Flow Kendali Data dan Transparansi (US6)

- **Ekspor**: Lainnya -> Data -> Ekspor -> aplikasi membuat arsip JSON/CSV berisi anak, catatan harian, pertumbuhan, tonggak, dan stok ASI bila ada, plus foto yang bisa diunduh -> dibagikan lewat share sheet. Tidak memasukkan token, kode undangan, atau data ruang lain.
- **Hapus ruang**: owner -> konfirmasi dengan peringatan jelas -> Edge Function memverifikasi owner -> RPC menghapus data ruang -> objek foto di Storage dibersihkan -> semua anggota kehilangan akses.
- **Hapus akun**: caregiver -> konfirmasi -> Edge Function menghapus akun dan keanggotaan; catatan bersama tetap ada dengan atribusi "Anggota yang keluar". Owner harus mengalihkan kepemilikan atau menghapus ruang dulu.
- **Keluar (sign out)**: SQLite lokal, sesi SecureStore, cache foto, antrean upload, dan pengingat lokal dibersihkan.
- **Transparansi**: "Sumber & metode" memuat penerbit, indikator, versi, tanggal pengambilan, checksum, dan status tinjauan; privacy policy, terms, lisensi open source, dan "Tentang iklan & privasi" tersedia dari layar masuk dan pengaturan.

## 11. Flow Iklan (US7, rilis v1.0)

### 11.1 Model

- Gratis didanai iklan **Google AdMob non-personalized** lewat `react-native-google-mobile-ads` + UMP.
- Hanya dua penempatan:
  1. Banner adaptive di ujung bawah konten gulir Hari Ini, hanya mode terang/gelap, tidak menempel di atas tab bar, tidak menutupi aksi cepat, timer, ringkasan, atau Undo.
  2. Satu kartu native di bagian "Untuk Orang Tua" pada tab Lainnya, dengan label "Iklan", penjelasan singkat, dan tautan "Tentang iklan & privasi".
- Tidak ada iklan di mode malam, onboarding/login, lembar catat, timer, pertumbuhan, momen, pengingat, keluarga/undangan, ekspor/hapus, dan halaman sumber.
- Tidak ada interstitial, app-open ads, rewarded video, autoplay bersuara, overlay, atau mediation.

### 11.2 Alur consent dan tampil

```text
Pengguna selesai onboarding -> masuk Hari Ini (mode terang/gelap)
  -> pertama kali mencapai permukaan iklan yang diizinkan
  -> penjelasan singkat "Kenapa ada iklan" + catat persetujuan penjelasan di perangkat
  -> form consent UMP
     -> jika canRequestAds = true: inisialisasi SDK malas, minta iklan non-personal
     -> jika ditolak: tidak ada inisialisasi SDK, tidak ada iklan, aplikasi tetap penuh
  -> iklan tampil dengan label "Iklan" buatan aplikasi
  -> beralih ke mode malam: komponen iklan langsung dilepas
  -> offline / gagal muat: slot hilang tanpa error dan tanpa geser layout
```

### 11.3 Batas data dan konten

- Request iklan hanya membawa: placement, unit ID, flag `nonPersonalizedOnly: true`, bahasa, versi aplikasi, dan platform. Tidak ada nama anak, berat, tanggal lahir, foto, catatan, ID ruang, atau kode undangan.
- Kategori diblokir: susu formula/pengganti ASI dan susu formula lanjutan, tembakau, alkohol, judi, dating, diet/body image, klaim medis/suplemen, politik.
- Blokir iklan formula mengikuti PP No. 28 Tahun 2024 Pasal 33 dan WHO Code. Ini hanya blokir iklan: mencatat formula dan mixed feeding tetap fitur kelas satu, tanpa stigma.
- Development/preview memakai test ads; release wajib memakai ID produksi dan menolak test ID. Audit dependensi hanya mengizinkan `react-native-google-mobile-ads` sebagai SDK iklan.
- Tidak ada tombol "Hapus iklan" di v1.0 karena Kindawn Plus belum ada.

## 12. Flow Stok ASI (US8, pasca-rilis)

```text
Selesai pompa -> "Simpan ke stok" (atau tambah manual)
  -> volume ml, waktu pompa, lokasi kulkas/freezer, opsional terkait sesi pompa + catatan
  -> daftar stok: saran "Pakai dulu" + alasan (CDC: thaw oldest first) + panduan pakai sesuai status

Alur thaw:
  stored (freezer) -> pindah ke kulkas (thawing, thaw_started_at)
  -> konfirmasi benar-benar leleh (thawed, thawed_at)
  -> digunakan / dibuang (ended_at)
  -> mencoba mengembalikan ke freezer: diblokir + sitasi CDC
  -> "Gunakan untuk minum": prefill botol ASI + item jadi used + panduan sisa minum CDC

Pengingat thaw:
  pengguna mengatur lead time 60-1440 menit
  -> jika ada stok beku dan pengingat susu aktif, planner membuat notifikasi thaw sebelum jadwal susu berikutnya
```

- Panduan waktu pakai dihitung dari konten CDC berversi. Tidak ada vonis "aman/tidak aman"; jika melewati panduan muncul label netral "Melewati panduan CDC" dan pengguna memilih tinjau, gunakan, atau buang. Aplikasi tidak menghapus stok otomatis.
- Guideline ini tetap perlu peninjau konten kesehatan sebelum rilis; tanpa peninjau, teks tampil dalam bahasa sumber dengan label atau ditahan.

## 13. Flow Lintas Fitur

### 13.1 Offline dan sinkronisasi

- Semua data domain dibaca dan ditulis ke SQLite lokal lewat PowerSync dan Drizzle. Server adalah otoritas sinkron dan konflik.
- Status yang terlihat: offline, menunggu sinkron, tersinkron, gagal. Pengguna bisa membuka detail masalah sinkron tanpa melihat payload mentah di log.

### 13.2 Keamanan akses

- RLS aktif di semua tabel; keanggotaan dan undangan hanya diubah lewat RPC/Edge Function.
- Foto di bucket privat; URL bertanda tangan berumur pendek.
- Token sesi di SecureStore, bukan di SQLite atau log.
- Hal-hal yang tidak boleh masuk log, crash, analytics, atau request iklan: nama anak, catatan, pengukuran, tanggal lahir, foto, kode undangan, token. Data tersebut tetap boleh diisi dan ditampilkan di ruang keluarga.

### 13.3 Arah pasca-v1.0

- **Kindawn Plus (Premium)**: spec terpisah, billing disepakati kemudian, satu langganan per ruang keluarga, menghapus iklan, menambah fitur non-inti. Tidak membayar-murihkan catat harian, mode malam, ekspor, hapus akun, sumber, dan data kesehatan inti. ADR disiapkan di T096.
- **Berbagi ala sosial media**: spec terpisah. Mulai dari lingkaran privat dan momen terpilih, profil anak dikelola orang tua, reaksi/komentar terbatas, laporan/blokir, moderasi, akun dewasa, tinjauan hukum. Bukan feed publik dan bukan Discovery anak di v1.0. Data dari fitur ini tidak boleh dipakai untuk menargetkan iklan.
- **Backlog lain**: ringkasan kunjungan/PDF untuk tenaga kesehatan, widget dan layar kunci, push opsional untuk aktivitas pasangan, sinkronisasi pengingat pribadi, mode tamu lokal, kunci biometrik dan enkripsi database lokal, ringkasan serah terima pengasuh, buku kenangan, panduan MPASI/alergen, jadwal imunisasi per negara, bahasa tambahan, indikator pertumbuhan lain, dan pusat dukungan pemberian susu netral.

## 14. Yang Tidak Dikerjakan di v1.0

- Diagnosis, skor risiko, atau rekomendasi dosis obat.
- Saran sleep training atau penilaian "baik/buruk" pola tidur.
- AI yang memberi kesimpulan kesehatan.
- Feed publik, discovery anak, atau komentar terbuka (arah pasca-rilis dengan spec dan moderasi).
- Billing Premium, tombol "hapus iklan", atau harga di dalam aplikasi.
- Web app, remote push, integrasi asuransi/telehealth, jadwal imunisasi.
- Enkripsi database lokal tingkat aplikasi dan kunci biometrik (backlog).

## 15. Urutan Pengerjaan

| Fase | Isi | Task | Gerbang keluar |
|---|---|---|---|
| 1 | Setup Expo, tooling lokal, token desain, i18n | T001-T009 | Dev build jalan, lint/typecheck/test hijau |
| 2 | Fondasi backend, RLS, PowerSync, auth, onboarding, shell | T010-T028 | Schema contract, pgTAP baseline, onboarding dan sync status lulus |
| 3 | US1 catat harian dan mode malam | T029-T040 | Skenario A offline, timer tahan kill, aksesibilitas dan mode malam |
| 4 | US2 ruang keluarga bersama | T041-T051 | Skenario B dua perangkat, RLS, pencabutan akses |
| 5 | US3 pengingat | T052-T061 | Skenario C dan pengujian perangkat fisik |
| 6 | US4 pertumbuhan | T062-T070 | Skenario D, validasi WHO dan copy netral |
| 7 | US5 momen dan foto | T071-T080 | Skenario E, antrean foto offline, checklist matrix |
| 8 | US6 kendali data | T081-T087 | Skenario F, ekspor/hapus, dependency allowlist |
| 9 | US7 iklan | T088-T096 | Skenario H, test ads perangkat fisik, guard privasi |
| 10 | US8 stok ASI (pasca-rilis) | T097-T103 | Skenario G, batas panduan CDC, pengingat thaw |
| 11 | Polish dan rilis | T104-T112 | Performa, aksesibilitas, keamanan, review konten, regresi, build produksi |

Urutan pengerjaan nyata: selesaikan fase 1-8, lalu fase 9 (iklan) agar cakupan v1.0 lengkap, lanjut fase 11 untuk rilis, dan kerjakan fase 10 (stok ASI) setelah rilis. Fase 10 tidak boleh menahan rilis v1.0.

## 16. Gerbang Mutu Sebelum Rilis

- Validasi metode WHO terhadap nilai referensi resmi dan copy netral tanpa kata diagnosis.
- Review konten kesehatan oleh peninjau manusia; tanpa peninjau, konten berbahasa sumber dengan label atau ditahan.
- Uji RLS, peran, undangan, alih kepemilikan, penghapusan, dan pencabutan akses.
- Uji sinkronisasi dua perangkat: online, offline, konflik, dan pencabutan anggota.
- Uji notifikasi lokal di perangkat fisik iOS dan Android, termasuk antrean maksimal 60.
- Uji iklan: consent UMP, nol request di mode malam dan layar sensitif, dua penempatan saja, tidak ada data anak di request, test ID vs production ID.
- Audit aksesibilitas: kontras AA, target sentuh, 200% teks, VoiceOver/TalkBack, reduced motion, mode malam.
- Review privasi dan hukum: UU PDP, kebijakan AdMob/UMP, label "Contains ads", Data Safety, privacy policy, ukuran audiens dewasa 18+.
- Kesiapan toko: kebijakan privasi, terms, hapus akun, sumber & metode, lisensi, tidak ada tempat kosong berlabel final.
