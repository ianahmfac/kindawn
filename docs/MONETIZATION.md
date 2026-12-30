# Rencana Monetisasi: Iklan dan Kindawn Plus

Status: keputusan pemilik produk per 2026-12-29. Detail teknis ada di `specs/001-kindawn-mvp/contracts/ads-and-monetization.md`; spesifikasi fitur ada di `specs/001-kindawn-mvp/spec.md` (User Story 7 dan FR-066 sampai FR-075).

## Keputusan

- **v1.0 gratis didanai iklan.** Semua fitur inti gratis: catatan harian, mode malam, satu ruang keluarga, pengingat, pertumbuhan, tonggak perkembangan, stok ASI saat sudah ada, ekspor, hapus akun, dan halaman sumber.
- **Premium menyusul setelah rilis.** Nama kerja: **Kindawn Plus**. Premium menghapus iklan dan menambah fitur non-inti. Implementasi billing masuk spec terpisah; v1.0 tidak memasang SDK pembayaran dan tidak menampilkan tombol beli palsu.
- **Data anak tidak pernah dijual atau dipakai untuk menargetkan iklan.** Ini batas yang tidak saya sarankan untuk dihapus. Nama, berat, tanggal lahir, dan foto tetap bisa diisi dan disimpan; yang dilarang adalah mengirimnya ke jaringan iklan atau memakainya untuk profiling.

## Model Iklan yang Dipilih

- Jaringan: **Google AdMob** lewat `react-native-google-mobile-ads`, dengan **UMP** untuk persetujuan.
- Mode: **non-personalized ads hanya**. Tidak ada iklan behavioral, remarketing, cross-app tracking, atau mediation. Tidak ada ATT prompt untuk iklan non-personal.
- Inisialisasi SDK malas: hanya setelah consent UMP mengizinkan dan hanya ketika slot yang diizinkan dibuka di mode terang/gelap. Mode malam, onboarding, login, pencatatan, timer, pertumbuhan, tonggak, pengingat, keluarga, ekspor/hapus, dan halaman sumber bebas iklan.
- Dua penempatan saja di v1.0:
  1. Satu banner adaptive di ujung bawah konten gulir layar Hari Ini, hanya di mode terang/gelap. Tidak menempel di atas tab bar, tidak menutupi tombol cepat, timer, ringkasan, atau snackbar Undo.
  2. Satu kartu native di bagian "Untuk Orang Tua" pada tab Lainnya, dengan label "Iklan" dan tautan "Tentang iklan & privasi".
- Tidak ada interstitial, app-open ads, rewarded video, autoplay bersuara, atau overlay yang menutupi kontrol.
- Kategori iklan diblokir: susu formula/pengganti ASI, tembakau/nicotine, alkohol, judi, dating, produk diet/body image, klaim medis atau suplemen, politik, dan kompetitor aplikasi bayi (opsional).

### Kenapa Iklan Susu Formula Diblokir, tetapi Ibu yang Memberi Formula Tetap Didukung

- **Yang diblokir hanya iklannya, bukan fiturnya.** Kindawn tetap mencatat botol formula dan mixed feeding sebagai fitur inti (FR-013), tanpa label, tanpa rasa bersalah, dan tanpa menganggapnya kegagalan.
- **Alasan hukum di Indonesia:** PP No. 28 Tahun 2024 (pelaksana UU No. 17 Tahun 2023 tentang Kesehatan) Pasal 33 melarang produsen/distributor susu formula bayi dan produk pengganti ASI melakukan promosi, diskon, penjualan langsung, penggunaan tenaga kesehatan/influencer, serta pengiklanan susu formula bayi, pengganti ASI, dan susu formula lanjutan di media massa, media luar ruang, dan media sosial. Kementerian Kesehatan menjelaskan aturan ini pada 10 Agustus 2024. Sumber: https://kemkes.go.id/id/penjelasan-aturan-susu-formula-bayi
- **Alasan etika dan kepercayaan:** ibu yang sedang berjuang menyusui membuka aplikasi ini justru di momen paling rentan. Menampilkan iklan formula di sana bisa terasa menekan, meskipun niatnya membantu. Kontrak iklan kita juga tidak bisa memverifikasi klaim iklan pihak ketiga.
- **Yang bisa dilakukan untuk mendukung ibu yang kesulitan memberi ASI:** log formula dan mixed feeding yang netral, ringkasan pemberian susu untuk dibawa ke tenaga kesehatan, serta (usulan backlog) pusat informasi pemberian susu netral dengan sumber resmi seperti IDAI/Kemenkes/WHO dan tanpa iklan. Ini butuh peninjau konten kesehatan, bukan iklan.
- **Jika tetap ingin konten bersponsor dari merek formula:** perlu keputusan pemilik dan tinjauan hukum tersendiri. Berdasarkan aturan di atas, iklan formula di aplikasi sangat berisiko melanggar, termasuk jika dikemas sebagai "konten edukasi" atau diskon. Jangan aktifkan tanpa nasihat hukum.
- Saat offline, consent ditolak, atau iklan gagal dimuat: slot hilang tanpa error dan tanpa menggeser tata letak.

Yang perlu jujur soal privasi: AdMob tetap SDK pihak ketiga. Google dapat memproses IP, informasi perangkat, dan interaksi iklan menurut ketentuannya sendiri. Kindawn tidak mengirim data anak atau data keluarga ke iklan, tetapi tidak bisa mengklaim "nol data ke pihak ketiga". Karena itu privacy policy, label App Store, dan Data Safety Google Play wajib menyebut Google AdMob dan UMP.

## Gratis vs Premium

| Area | Gratis (v1.0, dengan iklan) | Kindawn Plus (rencana) |
|---|---|---|
| Catatan harian, mode malam, timer | Ya, tanpa batas | Tetap sama |
| Ruang keluarga | Sesuai v1 (owner + pengasuh); batas khusus Premium belum ditetapkan | Kandidat: ruang tambahan atau slot pengasuh lebih banyak |
| Pengingat inti | Ya | Opsi lanjutan |
| Pertumbuhan WHO, tonggak CDC, stok ASI | Ya | Tetap sama |
| Ekspor, hapus akun, sumber & metode | Ya, selalu gratis | Tetap sama |
| Iklan | Dua penempatan yang diizinkan | Hilang total untuk ruang keluarga |
| Fitur tambahan | Dasar | Kandidat: buku kenangan/PDF ringkasan kunjungan, tema/ikon tambahan, widget, impor data, pengingat lanjutan, lebih banyak anak/ruang |

Prinsip harga:
- Fitur keselamatan dan hak data tidak pernah dipaywall: catat, mode malam, ekspor, hapus, sumber.
- Satu langganan untuk satu ruang keluarga; pengasuh yang diundang tidak membayar terpisah.
- Tidak ada iklan di dalam alur pembelian, tidak ada pembatalan yang dipersulit, tidak ada harga palsu atau hitung mundur buatan.
- Harga dan daftar fitur final ditentukan di spec premium, bukan di v1.0.

## Mengapa Iklan Dibatasi Sebegitu Ketat

- Pengalaman jam 3 pagi adalah alasan aplikasi ini ada. Iklan di mode malam atau di lembar catat akan merusak alasan orang memakai Kindawn.
- Data kesehatan anak dan iklan terpersonalisasi adalah kombinasi berisiko tinggi secara etika, kepercayaan, dan kemungkinan regulasi (UU PDP Indonesia, kebijakan iklan Google, aturan App Store dan Google Play).
- Pengiklan bayi sangat didominasi produk yang bersaing dengan ASI. Memblokir kategori itu melindungi pengguna dan mengurangi risiko etika.
- Iklan sebagai sumber pendapatan utama biasanya butuh volume besar; pendapatan per pengguna bisa kecil. Karena itu rencana premium tetap penting, dan penempatan iklan harus dipantau agar tidak merusak retensi.

## Arah "Mirip Sosial Media" untuk Setelah v1.0

Pemilik produk ingin suatu saat ada fitur seperti sosial media. Itu tidak masuk v1.0; v1.0 tetap ruang keluarga privat. Arah yang aman untuk spec berikutnya:

- **Berbagi momen opsional**: orang tua memilih momen (foto, tonggak, catatan) untuk dibagikan ke lingkaran keluarga/teman. Default selalu privat; tidak ada feed publik otomatis.
- **Profil anak dikelola orang tua**: halaman profil berisi nama, foto, tonggak terpilih, dan buku cerita. Akun tetap milik orang dewasa (18+), bukan akun anak.
- **Interaksi**: reaksi, komentar terbatas, atau "Fridge" ala aplikasi keluarga. Wajib ada laporan, blokir, moderasi, dan kontrol siapa yang bisa melihat per momen.
- **Tanpa penargetan iklan dari data anak**: iklan tetap non-personal dan tidak memakai data momen, usia, atau kesehatan anak.
- **Risiko yang harus ditinjau sebelum fitur ini dibuat**: UU PDP, aturan perlindungan anak, kebijakan Google Play Families dan App Store kids, penghapusan konten, hak cipta foto, keamanan anak, dan dampak psikologis perbandingan antar anak. Wajib spec, tinjauan hukum, dan desain moderasi tersendiri.
- **Data model**: skema sekarang tidak perlu tabel sosial. Tambahan tabel `shared_moments`, `sharing_circles`, `reactions`, `comments` dan seterusnya masuk spec terpisah; RLS tetap deny-by-default. Jangan menambah kolom publik ke tabel kesehatan sekarang.

## Akun dan Layanan yang Perlu Disiapkan

- Akun Google AdMob, dua app ID (Android, iOS), dua unit iklan (banner Hari Ini dan native Lainnya), pesan UMP untuk wilayah yang relevan (mulai Indonesia; siapkan EEA/UK bila perlu), kontrol pemblokiran kategori, dan nomor test device terdaftar.
- Perbarui privacy policy sebelum rilis: daftar Google AdMob/UMP sebagai pemroses iklan, jelaskan data yang mungkin diproses Google, dan tegaskan data anak tidak dipakai untuk iklan.
- Isi deklarasi "Contains ads" di App Store dan Google Play, Data Safety, dan label privasi.
- Tinjauan hukum independen sebelum rilis. Dokumen ini bukan nasihat hukum.
