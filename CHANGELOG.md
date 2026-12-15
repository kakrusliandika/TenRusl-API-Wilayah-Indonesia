# 📝 Riwayat perubahan (Changelog)

## Unreleased — Belum dirilis: refaktor kumulatif kategori 01–15 (2026-12-13)

Aplikasi 1.0.1 · REST API v1 · skema kanonis 2 · kandidat dataset lokal `v1.0.1-canonical.5`. Tidak ada klaim publikasi produksi atau persetujuan resmi independen. Tanggal menunjukkan dokumentasi perbaikan, bukan tanggal rilis.

### ✨ Perubahan

- Tambahkan tautan GitHub bersama setelah kontrol tema dan ekspor `.xlsx` khusus browser untuk cakupan nasional/regional, dengan metadata rilis, kode teks, validasi integritas, pembatalan, kompresi inkremental dan fallback.
- Dukung metadata HEAD terautentikasi tanpa pembacaan payload penuh pada rilis terpin; pertahankan preflight GET penuh dan verifikasi blok. Perketat preflight CORS tidak valid, client API sadar versi dan pesan error Excel terlokalisasi.
- Wajibkan bukti review yang terikat versi, inventaris dan perbandingan untuk persetujuan resmi; pertahankan byte canonical.5 dan cakupan rekaman. Pertahankan startup fail-closed dan packaging sumber.
- Perkuat penerimaan browser (workbook nasional dan kombinasi cakupan/level), regresi fault beban, smoke deployment eksak, bukti CI skema 2 dan gerbang Excel wajib. Perbarui README dan Markdown pendukung dalam bahasa Indonesia; tanpa dataset atau rilis produksi baru.
- Pindahkan aset frontend dan favicon yang dipelihara manual ke `frontend/`; hasilkan `public/`, `dist/` dan inventaris dari sumber; packaging hanya sumber dengan daftar izin eksak dan kebijakan Git ignore. Pertahankan data kanonis serta registry dalam Git. Checkout bersih menghasilkan ulang output.
- Hadirkan logo/favicon SVG lokal dan sprite konsisten, pertahankan byte bendera; pisahkan beranda dari Playground; sempurnakan 28 rute, navigasi bersama, ID/EN/AR, RTL dan kontrol tema.
- Perbaiki pembacaan/pembuatan metadata berbatas dan validasi ukuran untuk provenance yang diperluas (maksimum bersama 256 KiB); pisahkan regresi native dari bukti ambang V8, gunakan profil smoke Docker loopback berbatas.
- Kandidat `.5` memisahkan pengayaan BPS, luas dan RW berikutnya dari `.4` immutable; tanpa klaim persetujuan atau publikasi resmi.
- Selaraskan versi kandidat lokal, checksum, publikasi immutable, kepercayaan runtime eksplisit, laporan provenance per atribut dan pengayaan dry-run. Perubahan OpenAPI memerlukan kandidat `.4`; snapshot sebelumnya tetap immutable. Tanpa rewrite massal data atau metadata rekaan.
- Perketat pembatalan cache, penggunaan ulang search kanonis lintas bahasa, reader, keamanan dan adapter. Pertahankan struktur respons API, alias Inggris dan perilaku read-only; origin jarak jauh dan pin eksplisit untuk edge/serverless.
- Pisahkan explorer/request/search Playground, pertahankan bahasa dan identitas respons, bedakan kabupaten/kota Bogor berdasarkan jenis dan ID, pertahankan respons error mentah. HEAD unduhan memakai Repr-Digest; versi tidak cocok dan metadata error menonaktifkan tautan usang. HTML 404 dan JSON API 404 tetap berbeda.
- Tambah gerbang sumber/secret dan regresi, matriks browser native, benchmark berbatas, packaging kandidat CI ketat, verifikasi native/edge dan unggah bukti. Perbarui panduan teknis, penyedia, kebijakan keamanan dan README.

### ⚙️ Kompatibilitas dan tindakan operator

- Pindahkan/cadangkan aset manual sebelum mengeluarkan `public/` dari Git; output build, secret lokal dan artefak deployment usang tidak boleh masuk paket sumber. Arsipkan laporan audit lama di luar repository aktif. Bangun ulang frontend setelah perubahan changelog dan paket deployment; jangan edit inventaris hasil build secara manual.
- Pertahankan ID string skema 2 (4/8/12/16 digit) dan nama kanonis; gunakan `jenis` untuk label. ID lama memerlukan pemetaan ditinjau, bukan penambahan prefix/padding.
- Host aplikasi menolak `/data/` mentah; konsumen statis memakai origin immutable terpisah yang disetujui. Production/edge membutuhkan versi eksplisit dan pin ditinjau independen. Pin kandidat lokal bukan persetujuan.
- Rollback memulihkan artefak aplikasi, versi dataset, checksum dan origin yang cocok dan disetujui; simpan rilis sebelumnya. Belum ada sertifikasi rollback native/live.

### 🧪 Status verifikasi

Implementasi lokal dan laporan struktur tersedia; Node 24 native, cakupan Vitest, matriks browser lengkap, CI hosted, penyedia/staging, rekonsiliasi resmi dan persetujuan produksi masih belum selesai. Lihat [pengembangan](docs/DEVELOPMENT.md) dan [penerapan](docs/DEPLOYMENT.md). Skor target merupakan sasaran penerimaan, bukan sertifikasi terukur.

## 📚 Catatan kandidat historis

Entri berikut menggambarkan pekerjaan terdahulu, bukan status deployment sekarang.

## Unreleased — Kandidat migrasi kanonis

Aplikasi `1.0.1` · path API `v1` · skema `2` · kandidat dataset `v1.0.1-canonical.1`.

### ⚠️ Perubahan yang memutus kompatibilitas (Breaking)

- ID kanonis string 4/8/12/16 digit menggantikan ID lama 2/4/6/10. Kode resmi terpisah; konsumen wajib migrasi lewat pemetaan terverifikasi.
- Rekaman menggunakan atribut kanonis termasuk `kode_kemendagri`, `kode_bps`, `kode_lokal`, `nama_singkat_lain`, `kode_pos`; jenis administratif diperluas. Metadata tidak diketahui boleh null.
- Indeks induk immutable menggantikan sumber datar dan artefak detail per rekaman. Tidak ada kompatibilitas otomatis dengan ID lama.

### ✨ Perubahan

- Phase 01–03: lengkapi 78 shard DIY (438 rekaman), koreksi induk Papua Barat Daya, validator kanonis. Nasional 91.600 rekaman, bukan verifikasi resmi terkini.
- Phase 04–06: provenance/registry ID, build immutable, shard kandidat Bloom search, reader dan API terverifikasi.
- Phase 07–09: rate limiting berbobot, CSP, snapshot kontrak frontend, ID/EN dan tema, packaging JSON-only.
- Phase 10–12: builder deployment bersama, origin distribusi, Node/Docker/Nginx, fixture dan unit test kanonis.
- Phase 13–15: integration test, pengukuran dataset nyata, migrasi gerbang mutu, workflow CI kandidat dan dokumentasi.

### 📋 Status rilis

Belum dirilis. Instalasi bersih Node 24/npm native, cakupan Vitest, Chromium, Docker/Wrangler, CI hosted, rekonsiliasi resmi dan gerbang produksi live masih pending. Pembersihan file lama adalah tindakan operator. Lihat [gerbang pengembangan](docs/DEVELOPMENT.md) dan [kontrak migrasi](docs/API-REFERENCE.md).

## 🗂️ Snapshot historis

Laporan audit sebelumnya (`audit-report.md`, `audit-laporan.md`, `refactor-report.md`) merupakan bukti historis untuk diarsipkan di luar checkout aktif; skor, perintah dan jumlah data lamanya bukan kontrak saat ini.

### Kandidat korektif setelah Phase 15 (2026-12-11)

- Perbaiki fixture kredensial sintetis dan kelengkapan impor paket Worker hasil kompilasi.
- Tambah konteks Docker deny-by-default dan gunakan di CI.
- Pin kebijakan script lifecycle npm pada versi lockfile; instalasi native dan audit masih pending.
- Wajibkan nol perbedaan teramati pada gerbang referensi resmi.
- Izinkan staging build penyedia terisolasi dan bersihkan rilis hasil build sementara.
- Bukti lokal tidak mengotorisasi deployment produksi.

### Perbaikan terdahulu — Phase 01–09 (belum dirilis)

- ZIP sumber memakai daftar izin eksak dan secret scan hasil ekstraksi; `.env` lokal dikecualikan, bukan dihapus.
- Review provenance mencatat bukti resmi belum selesai dan perbedaan satu desa tanpa mengubah ID atau data kanonis.
- Pin katalog checksum tepercaya wajib untuk production/edge; versi dan konten diperiksa independen dari respons storage. Preflight unduhan dan integritas per blok menolak korupsi; header digest mendukung verifikasi konsumen.
- Host aplikasi tidak lagi menyajikan `/data/` mentah; gunakan origin distribusi immutable berversi. Ini perubahan kompatibilitas konsumen aset langsung, bukan penghapusan rute API v1.
- Normalisasi search/cache, pertahankan kompatibilitas kueri pendek dengan batas scope dan biaya pencarian luas lebih tinggi; perbaiki kontrak frontend serta header keamanan.
- Perluas regresi unit/integration, perbarui fixture penyedia, wajibkan konsistensi pin kandidat CI/Docker serta smoke aplikasi/origin terpisah. Gerbang browser native dan dataset nyata tetap eksplisit; tanpa perubahan ambang cakupan atau dependency.
- Paket ini tidak menyatakan publikasi produksi, persetujuan data resmi, CI native atau penerimaan penyedia.
