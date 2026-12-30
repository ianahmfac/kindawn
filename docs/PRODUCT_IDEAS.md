# Ide Produk, Celah, dan Pertanyaan Terbuka

Dokumen ini mencatat ide tambahan dan kritik terhadap brief awal. Semua yang masuk ke v1 sudah tercermin di `specs/001-kindawn-mvp/spec.md`; ide yang belum masuk dicatat sebagai backlog.

## Penilaian Singkat

Idenya kuat karena tiga hal: masalahnya nyata dan berulang setiap hari, momen pemakaiannya jelas (jam 3 pagi, satu tangan, sinyal buruk), dan prinsip "inform, never diagnose" memberi batas yang tegas. Kombinasi catatan harian, tumbuh kembang, dan momen pertama juga membuat aplikasi ini dipakai setiap hari lalu tetap bernilai bertahun-tahun.

Risiko terbesarnya bukan fitur, tetapi lima hal: sinkronisasi offline yang andal, keamanan data anak, akurasi konten kesehatan, iklan yang bisa merusak kepercayaan atau pengalaman jam 3 pagi, dan scope yang terlalu lebar untuk rilis pertama. Rencana kerja membagi empat tahap: MVP (catatan harian + ruang keluarga), v1.0 (pengingat, pertumbuhan, momen, kendali data, dan iklan non-personal yang dijaga ketat), lalu pasca-rilis stok ASI, Premium, dan berbagi ala sosial media.

## Ide yang Saya Tambahkan ke Rencana

1. **Quick-log dengan nilai terakhir dan Undo.** Botol memakai volume dan jenis terakhir, popok langsung satu ketuk, timer menyusui/pompa bisa dilanjutkan setelah aplikasi tertutup. Setiap simpan punya Undo minimal 5 detik, bukan dialog konfirmasi.
2. **Ruang keluarga dengan peran yang jelas.** Satu pemilik (owner) dan pengasuh (caregiver). Pemilik bisa mengundang, mengeluarkan anggota, dan mengalihkan kepemilikan. Rekaman tetap milik ruang anak; atribusi anggota yang keluar menjadi "Anggota yang keluar".
3. **Beberapa anak dalam satu ruang keluarga.** Cukup satu lapisan data tambahan, dan langsung berguna untuk kembar atau anak kedua.
4. **Pengingat disimpan per perangkat, bukan dibagi ke seluruh keluarga.** Pengingat pompa milik ibu yang memompa; pengingat vitamin bisa dibuat masing-masing pengasuh. Ini mencegah notifikasi ganda dan tidak perlu server push di v1.
5. **Usia terkoreksi untuk daftar tonggak perkembangan.** CDC menyarankan usia terkoreksi untuk bayi yang lahir lebih dari 3 minggu sebelum perkiraan tanggal lahir. Aplikasi menandai "Usia terkoreksi" dan menyediakan sakelar ke usia lahir.
6. **Halaman "Sumber & metode".** Setiap angka pertumbuhan, daftar tonggak, dan panduan stok ASI membawa penerbit, versi/tanggal halaman, tanggal pengambilan, dan status tinjauan terjemahan. Ini membuat janji "cited WHO or CDC" bisa diaudit.
7. **Kurva yang netral secara desain, bukan hanya kata.** Tanpa warna merah/kuning/hijau, tanpa label diagnosis, tanpa persentil saat nilai di luar rentang tervalidasi, dan selalu ada tabel sebagai alternatif grafik.
8. **Kendali data sebagai fitur inti.** Ekspor arsip keluarga, hapus akun, hapus ruang, dan pembersihan data lokal saat keluar atau dikeluarkan. Pengguna pemilik dengan anggota lain harus mengalihkan kepemilikan atau menghapus ruang dulu.
9. **Panduan stok ASI yang tidak otomatis menghakimi.** Waktu pakai dihitung dari tabel CDC, tidak ada vonis "aman/tidak aman", tidak ada penghapusan otomatis, dan alur leleh dibedakan antara "mulai dipindah ke kulkas" dan "benar-benar leleh".
10. **Bahasa Indonesia sebagai default** dengan Inggris sebagai bahasa kedua, format angka/tanggal mengikuti locale, dan terjemahan konten kesehatan wajib ditinjau manusia.
11. **Fondasi offline-first sejak awal.** Bukan mode offline tempelan. Data dibaca dan ditulis ke SQLite lokal, lalu disinkronkan.

## Keputusan Pemilik 2026-12-29

- **Nama**: Kindawn ("kin" + "dawn", bahasa Inggris gaya baru; tagline "A quiet companion for the early years."). Pending pengecekan merek, domain, dan nama toko.
- **Platform**: Android dan iOS (ponsel dan tablet).
- **Peninjau konten kesehatan**: belum ada saat ini. Konten kesehatan berbahasa Indonesia tidak boleh diberi label "sudah ditinjau" sampai ada peninjau manusia; sementara itu tampil dalam bahasa sumber dengan label jelas atau ditahan dari rilis.
- **Monetisasi**: iklan di v1.0 sebagai sumber pendapatan, Premium ("Kindawn Plus") menyusul. Model yang dipilih: AdMob non-personalized, dua penempatan aman, tanpa data anak ke iklan. Detail di `docs/MONETIZATION.md`.
- **Arah jangka panjang**: fitur mirip sosial media (berbagi momen, profil anak yang dikelola orang tua, lingkaran keluarga/teman, reaksi) setelah v1.0 lewat spec terpisah, bukan feed publik di rilis pertama.
- **Aturan lama "No ads" sudah dicabut** dan Konstitusi naik ke versi 2.0.0. Larangan yang tetap: menjual data anak, iklan behavioral, iklan di mode malam/alur sensitif, dan mengirim data anak ke pengiklan.

## Monetisasi dan Arah Sosial Media

### Iklan yang Dipilih

- **Jaringan**: Google AdMob lewat `react-native-google-mobile-ads` + UMP. Bukan karena paling "bersih", tetapi karena mengikuti keputusan pemilik untuk mencari uang dari iklan. SDK ini tetap pihak ketiga dan bisa memproses data perangkat/interaksi iklan sesuai kebijakan Google; karena itu privacy policy dan label toko harus jujur menyebutnya.
- **Non-personalized saja**: tanpa behavioral targeting, tanpa remarketing, tanpa cross-app tracking, tanpa ATT prompt. Semua request memakai `requestNonPersonalizedAdsOnly: true`.
- **Dua penempatan**: banner di ujung bawah konten gulir Hari Ini (hanya mode terang/gelap) dan satu kartu native di bagian "Untuk Orang Tua" pada tab Lainnya. Label "Iklan" dirender aplikasi.
- **Bebas iklan total**: mode malam, onboarding/login, lembar catat, timer, pertumbuhan, tonggak, pengingat, keluarga/undangan, ekspor/hapus, dan halaman sumber. Tidak ada interstitial, app-open ads, rewarded video, autoplay bersuara, atau overlay.
- **Data anak tidak masuk iklan**: request hanya membawa placement, unit ID, flag non-personal, bahasa, versi aplikasi, dan platform. Nama, berat, tanggal lahir, foto, catatan, ID ruang, dan kode undangan dilarang masuk.
- **Kategori diblokir**: susu formula/pengganti ASI dan susu formula lanjutan, tembakau, alkohol, judi, dating, diet/body image, klaim medis/suplemen, politik. Ini blokir **iklan**, bukan fitur: log formula dan mixed feeding tetap didukung penuh dan tidak dihakimi. Alasan hukumnya, PP No. 28 Tahun 2024 Pasal 33 melarang promosi dan pengiklanan susu formula bayi/pengganti ASI, termasuk di media sosial. Untuk ibu yang kesulitan memberi ASI, yang ditambahkan adalah dukungan informasi netral bersumber resmi (backlog), bukan iklan.
- **Kapan iklan dimuat**: SDK baru diinisialisasi setelah penjelasan singkat + consent UMP dan hanya saat slot yang diizinkan tampil di mode terang/gelap. Jika consent ditolak, offline, atau iklan gagal dimuat, slot hilang tanpa error dan tanpa geser layout.

### Premium ("Kindawn Plus", rencana)

- Satu langganan per ruang keluarga; pengasuh yang diundang tidak membayar.
- Menghapus semua iklan dan menambah fitur non-inti: kandidatnya buku kenangan/PDF ringkasan kunjungan, tema/ikon tambahan, widget, impor data, pengingat lanjutan, lebih banyak anak/ruang, atau slot pengasuh ekstra.
- **Gratis selamanya**: catat harian, mode malam, ruang keluarga (owner + pengasuh), pengingat inti, pertumbuhan, tonggak, stok ASI, ekspor, hapus akun, dan "Sumber & metode". Jangan pernah memaywall hak data atau fitur keselamatan.
- Billing belum dibuat di v1.0. Tidak ada tombol "Hapus iklan" atau harga palsu. Spec premium terpisah (ADR di `docs/decisions/003-premium-billing.md`, dibuat di T096).

### Arah "Mirip Sosial Media"

Pemilik ingin ke depannya aplikasi terasa seperti sosial media. Untuk anak usia 0-36 bulan, feed publik dan discovery anak adalah risiko tinggi. Rencana yang saya sarankan:

- **Fase 1 (pasca-v1.0)**: berbagi momen terpilih (foto/tonggak/catatan) ke lingkaran keluarga atau teman yang diundang. Default privat, setiap momen dipilih manual, ada kontrol siapa yang bisa melihat.
- **Fase 2**: profil anak yang dikelola orang tua (nama, foto, tonggak terpilih), reaksi dan komentar terbatas, tautan "Fridge" untuk kakek-nenek.
- **Wajib sebelum fitur apa pun dirilis**: laporan dan blokir, moderasi, persetujuan orang tua, akun hanya untuk dewasa (18+), kebijakan privasi baru, peninjauan UU PDP dan kebijakan toko aplikasi, serta rencana penanganan konten berbahaya.
- **Tidak boleh**: data dari fitur sosial dipakai untuk menargetkan iklan; foto/tonggak anak muncul di feed publik tanpa opt-in eksplisit; iklan di dalam lingkaran keluarga.
- Detail teknis dan guardrail ada di `docs/MONETIZATION.md` dan FR-075 di spec. Skema database v1.0 tidak menambah tabel sosial; semuanya masuk spec terpisah.

## Celah dan Hal yang Perlu Diperjelas dari Brief Awal

1. **"Instantly visible" tidak berlaku saat perangkat offline.** Yang bisa dijanjikan: saat keduanya online, perubahan muncul dalam hitungan detik; saat offline, perubahan masuk antrean dan tersinkron saat koneksi kembali. Status offline, menunggu sinkron, tersinkron, dan gagal harus terlihat.
2. **Kurva WHO untuk usia 24-36 bulan perlu keputusan sumber.** CDC di Amerika menyarankan WHO sampai di bawah 2 tahun lalu pindah ke kurva CDC 2000. WHO sendiri punya standar 0-60 bulan. Untuk produk 0-36 bulan, rencana ini memakai WHO 0-36 bulan secara konsisten dan menjelaskan di "Sumber & metode" bahwa tenaga kesehatan bisa memakai grafik lain, terutama setelah 24 bulan. Jangan mencampur dua kurva dalam satu grafik tanpa keputusan sadar.
3. **"Normal" dan "delayed" bisa lolos lewat desain.** Zona warna, badge persentil, panah naik/turun, atau kalimat "di bawah rata-rata" sama saja dengan diagnosis. Kontrak desain dan copy melarang kata dan pola tersebut, termasuk di pengingat dan materi toko.
4. **Batch WHO perlu metode yang tervalidasi, bukan interpolasi asal.** Tabel WHO yang umum dipakai bulanan. Cara memetakan usia hari ke baris LMS dan apakah interpolasi bulanan setara dengan keluaran resmi WHO harus diverifikasi dan diuji terhadap nilai referensi resmi sebelum fitur grafik digarap. Ini gerbang wajib di tugas T062-T064.
5. **Stok ASI adalah area paling sensitif secara medis.** Panduan CDC membedakan susu baru, susu beku, susu yang dilelehkan, dan sisa minum; jam 24 jam dihitung dari saat benar-benar leleh, bukan saat dikeluarkan dari freezer. Karena itu stok ASI diletakkan sebagai P3 setelah rilis v1.0 dan tidak boleh memakai angka karangan atau kata "aman".
6. **"Tanpa mengetik" tetap harus menerima angka tidak biasa.** Volume 75 ml atau 135 ml tidak selalu ada di preset. Preset dan stepper untuk jalur umum, plus keypad opsional untuk angka lain, tanpa mengubah jalur dua ketuk.
7. **Kode undangan adalah permukaan serangan.** Kode harus punya entropi cukup, disimpan sebagai hash, sekali pakai, kedaluwarsa maksimal 24 jam, dibatasi percobaannya, dan bisa dicabut. Peran dan batas akses tidak boleh hanya dicek di UI.
8. **Mengeluarkan anggota tidak menghapus data yang sudah tersalin.** Server langsung menolak akses, dan aplikasi menghapus salinan lokal saat perangkat daring berikutnya. Tetapi jika seseorang sudah menyalin data atau tidak pernah membuka aplikasi lagi dalam keadaan online, aplikasi tidak bisa menghapusnya dari jarak jauh. Kebijakan privasi harus jujur menyebut batas ini.
9. **Notifikasi iOS punya batas antrean.** Pengalaman lapangan menunjukkan sekitar 64 notifikasi tertunda; Apple tidak membuka kuota itu di dokumentasi UserNotifications saat ini. Rencana memakai plafon 60, menjadwalkan satu per satu dalam jendela bergulir, dan membangun ulang saat aplikasi dibuka atau log berubah. Pengingat juga bukan alarm tepat waktu di Android tanpa izin exact alarm.
10. **Akun wajib saat onboarding adalah pilihan sadar.** Tidak ada mode tamu di v1 karena sinkronisasi, kepemilikan data, dan undangan menjadi jauh lebih rumit. Setelah onboarding, semua fitur harian tetap jalan offline. Mode lokal tanpa akun bisa diuji nanti jika data menunjukkan orang berhenti di layar daftar.
11. **Terjemahan konten kesehatan tidak boleh mengandalkan mesin.** Nama penerbit dan angka WHO/CDC netral, tetapi kalimat tonggak perkembangan dan panduan ASI harus ditinjau tenaga yang kompeten. Jika peninjau belum ada, konten tampil dalam bahasa sumber dengan label jelas; itu lebih jujur daripada terjemahan mesin yang terlihat resmi.
12. **Sisi hukum dan kepatuhan toko aplikasi butuh pemilik yang jelas.** UU PDP Indonesia, kebijakan privasi, formulir Data Safety Google Play, dan label privasi App Store perlu ditinjau sebelum rilis. Rencana ini bukan nasihat hukum. Enkripsi database lokal tingkat aplikasi (SQLCipher) belum masuk v1; v1 mengandalkan enkripsi perangkat, token di secure storage, dan bucket privat. Itu harus ditulis apa adanya di halaman privasi.
13. **Anak tidak berhenti di 36 bulan secara mendadak.** Setelah 36 bulan, riwayat tetap bisa dibaca dan diekspor; grafik berhenti di 36 bulan dengan catatan netral. Jangan mengunci data atau menghapus log.
14. **Bayi prematur punya dua jenis usia.** CDC memakai usia terkoreksi untuk tonggak perkembangan. Grafik pertumbuhan WHO tidak otomatis dikoreksi di v1 karena keputusan klinisnya lebih beragam; aplikasi menyarankan diskusi dengan tenaga kesehatan.
15. **Mode malam bukan sekadar tema gelap.** Pada jam 3 pagi, yang dibutuhkan adalah tombol besar, layar rendah silau, tanpa foto terang, dan tanpa kartu sekunder. Karena itu mode malam punya token, kepadatan, dan target sentuh sendiri (utama minimal 64 pt).
16. **Foto punya risiko privasi sendiri.** Foto ponsel sering membawa lokasi GPS. Semua foto harus diperkecil, di-encode ulang ke JPEG agar metadata hilang, disimpan di bucket privat, dan diakses lewat URL bertanda tangan berumur pendek.
17. **Rencana awal terlalu besar untuk satu rilis.** Enam bidang fitur sekaligus mudah membuat semuanya setengah jadi. Urutan prioritas di spec memisahkan MVP, cakupan rilis v1.0 (termasuk iklan), dan stok ASI pasca-rilis.
18. **Iklan dan sosial media mengubah risiko produk.** Iklan menambah pihak ketiga (Google AdMob/UMP) dan kewajiban disclosure; sosial media menambah moderasi, keamanan anak, dan risiko hukum. Keduanya tidak boleh dikerjakan setengah hati. Iklan dibatasi di dua penempatan dan tidak menyentuh data anak; sosial media ditunda ke spec terpisah dengan default privat.
19. **Peninjau konten kesehatan belum ada.** Ini bukan alasan memakai terjemahan mesin. Konten kesehatan Indonesia tetap berstatus belum ditinjau sampai ada dokter anak, bidan, atau tenaga kesehatan kompeten yang menandatangani; sampai saat itu gunakan bahasa sumber dengan label atau tahan konten tersebut dari rilis. Rekrutmen peninjau adalah tugas pemilik produk.

## Backlog Setelah v1.0

- **Kindawn Plus (Premium)**: langganan per ruang keluarga yang menghapus iklan dan menambah fitur non-inti; butuh spec dan ADR billing terpisah.
- **Berbagi momen ala sosial media**: lingkaran keluarga/teman, momen terpilih, reaksi, komentar terbatas, profil anak yang dikelola orang tua; butuh moderasi, laporan/blokir, tinjauan hukum, dan spec terpisah.
- **Pusat dukungan pemberian susu netral**: informasi pemberian ASI, formula, dan mixed feeding dengan sumber resmi (IDAI/Kemenkes/WHO), tanpa iklan dan tanpa menghakimi; wajib ditinjau tenaga kesehatan. Ini menjawab kebutuhan ibu yang kesulitan memberi ASI tanpa melanggar larangan iklan formula.
- **Ringkasan kunjungan**: satu layar atau PDF berisi pertumbuhan terakhir, ringkasan pola makan/tidur/popok beberapa hari terakhir, dan daftar pertanyaan untuk tenaga kesehatan. Tidak memberi diagnosis; hanya merapikan catatan keluarga.
- **Widget dan layar kunci**: tombol cepat "Catat botol" atau "Mulai tidur" lewat WidgetKit/Glance. Perlu modul native tambahan dan pengujian baterai.
- **Push opsional untuk aktivitas pasangan**: dikirim ringkas dan bisa dimatikan, misalnya "2 catatan baru dari Ayah", bukan setiap log.
- **Sinkronisasi pengingat pribadi antarperangkat milik satu akun**: bucket per pengguna, tetap tanpa membagikan pengingat pompa ke pasangan.
- **Mode tamu lokal**: mulai mencatat tanpa akun, lalu klaim data saat mendaftar. Perlu alur klaim ruang dan pengujian kehilangan data yang cermat.
- **Kunci aplikasi biometrik dan enkripsi database lokal**: untuk ancaman perangkat yang lebih tinggi, dengan biaya performa dan kompatibilitas yang harus diukur.
- **Ringkasan serah terima pengasuh**: "sejak jam 7 pagi: susu terakhir, tidur terakhir, popok terakhir, catatan penting".
- **Buku kenangan cetak atau PDF**: dibuat hanya atas permintaan keluarga, dari data dan foto milik mereka.
- **Panduan MPASI dan alergen**: hanya dengan peninjauan konten medis dan sumber resmi; jangan menambah angka atau rekomendasi tanpa itu.
- **Jadwal imunisasi per negara**: bermanfaat, tetapi risiko konten tinggi karena jadwal berbeda per negara dan mudah kedaluwarsa. Butuh pemilik konten lokal dan pembaruan berkala.
- **Dukungan bahasa tambahan** dengan proses tinjauan yang sama.
- **Indikator pertumbuhan lain** (berat menurut panjang, BMI setelah 2 tahun) hanya setelah metode dan tampilan netralnya disetujui.

## Sengaja Tidak Dibuat di v1.0

- Diagnosis, skor risiko, atau rekomendasi dosis obat.
- Saran sleep training atau penilaian "baik/buruk" untuk pola tidur.
- Feed publik, discovery anak, atau komentar terbuka di v1.0. Berbagi ala sosial media adalah arah pasca-rilis dengan guardrail di atas.
- Iklan terpersonalisasi/behavioral, iklan susu formula atau pengganti ASI, iklan di mode malam/alur sensitif, atau penjualan data.
- Chat AI yang memberi kesimpulan kesehatan.
- Skor atau streak yang membuat orang tua merasa bersalah jika tidak mencatat.

## Pertanyaan Terbuka untuk Pemilik Produk

Sudah dijawab:
- **Nama**: Kindawn (pending clearance).
- **Platform**: Android dan iOS.
- **Peninjau konten kesehatan**: belum ada; mitigasi source-language/held content, rekrutmen jadi tugas pemilik.
- **Model pendanaan**: iklan di v1.0 + Premium menyusul; batas data anak dan penempatan iklan sudah ditetapkan di kontrak.

Masih terbuka:
1. Pasar dan bahasa peluncuran pertama: Indonesia saja, atau Indonesia dan Inggris sejak hari pertama. (Default rencana: Indonesia default, Inggris tersedia.)
2. Target waktu rilis dan ukuran tim, untuk memetakan tugas mana yang berjalan paralel.
3. Region data (misalnya Singapura) dan kebutuhan khusus UU PDP menurut penasihat hukum.
4. Rencana harga dan daftar fitur Kindawn Plus; kapan premium mulai dikerjakan setelah v1.0.
5. Prioritas dan cakupan fitur sosial media: apakah hanya lingkaran keluarga, atau juga feed publik/profil yang bisa ditemukan. Rekomendasi saya: mulai dari lingkaran privat, jangan buka discovery anak.
6. Apakah iklan boleh tetap tampil untuk pengguna yang menolak consent di wilayah tertentu, atau aplikasi harus sepenuhnya tanpa iklan untuk mereka. (Rencana teknis: tanpa consent berarti tanpa iklan.)

## Langkah Berikutnya

1. Baca dan setujui `specs/001-kindawn-mvp/spec.md`, `DESIGN.md` (termasuk referensi UI baru), `docs/MONETIZATION.md`, dan pertanyaan terbuka di atas.
2. Jika ada jawaban yang mengubah scope, jalankan `/speckit.clarify` atau perbarui spec dulu.
3. Jalankan `/speckit.analyze` untuk cek konsistensi spec, plan, dan tasks.
4. Mulai implementasi dari T001 di `specs/001-kindawn-mvp/tasks.md` lewat `/speckit.implement`.
