# 🗂️ Kontrak basis data

[README](../README.md) · [Kualitas data](DATA-QUALITY.md) · [API](API-REFERENCE.md)

Sumber kanonis berupa JSON, skema 2. API menyediakan empat tingkatan administratif. ID internal berupa string yang terpisah dari kode Kemendagri/BPS. Pertahankan nol di depan; jangan turunkan pengenal resmi dari ID internal. Snapshot sumber memuat 38 provinsi, 514 kabupaten/kota, 7.285 kecamatan dan 83.763 desa/kelurahan atau padanan lokal (91.600 total). Ini jumlah struktural, bukan bukti cakupan resmi terkini.

| Tingkatan | Path kanonis | Panjang ID internal | Induk |
|---|---|---:|---|
| Provinsi | `data/provinsi.json` | 4 | tidak ada |
| Kabupaten/kota | `data/kabupaten/<province-id>.json` | 8 | provinsi |
| Kecamatan | `data/kecamatan/<regency-id>.json` | 12 | kabupaten/kota |
| Desa/kelurahan | `data/kelurahan/<district-id>.json` | 16 | kecamatan |

Atribut kanonis dan tipe yang diterima: [types.ts](../src/core/types.ts), [validator.ts](../src/core/validator.ts). `kode_kemendagri` adalah kode resmi bertitik, `kode_bps` string nullable, `kode_pos` array nullable string lima digit unik. Nama resmi, jenis lokal dan alias dipertahankan. `rukun_warga` nullable atau array satuan lokal bertipe dengan `id`, `kelurahan_id`, string `nomor`, `jenis` (`rw`/`equivalent`), `nama` nullable, `source_id` dan `rukun_tetangga` nullable. RT memiliki `id`, `rw_id`, `nomor`, `jenis` (`rt`/`equivalent`), `nama`, `source_id`. ID berbentuk `<village-id>:rw:<nomor>` dan `<rw-id>:rt:<nomor>`. Tolak nomor duplikat dalam induk sama, konversi numerik, atribut tak dikenal, relasi rusak dan provenance tidak tepercaya. RT/RW satuan lokal, bukan tingkatan Kemendagri baru.

`null` berarti tidak diketahui/tidak tersedia tanpa bukti; bukti tidak berlaku yang ditinjau berbeda. Array kosong adalah koleksi teramati kosong, bukan cakupan rekaan. `data/registry/ids.json` mengelola identitas stabil; `sources.json` mengelola digest berkas dan bukti yang ditinjau; `migrations.json` mencatat perubahan identitas yang disetujui saja. Jangan membuat migrasi untuk pengayaan metadata biasa.

Rilis immutable dibangun dari berkas kanonis di `.staging/` privat. Masing-masing berisi `meta.json`, `manifest.json`, `checksum.json`, indeks hierarki, shard/catalog pencarian, objek distribusi JSON/CSV/NDJSON serta ekstensi lookup jika tersedia. Verifikasi runtime memakai SHA-256 `checksum.json` yang disetujui terpisah; objek dan unduhan diperiksa. Jangan edit `public/data/<version>/` atau `dist` hasil build secara manual.

Jalankan `npm run validate:canonical`, `npm run data:report`, bangun kandidat baru melalui `npm run build:data -- --stage-only --version <fresh-version>`, validasi dengan `npm run data:validate-shards -- --stage <actual-stage>`. Pengayaan memakai `scripts/enrich-canonical-data.mjs` (default dry-run); periksa CLI dan bukti review sebelum menerapkan. Cadangkan berkas kanonis dan registry, gunakan mode pemeliharaan dan catat transaksi/persetujuan. Rollback memakai cadangan disetujui serta memulihkan aplikasi, versi, origin dan pin checksum yang cocok. Jangan memindahtangankan ID lama untuk mengisi atribut kosong.

## 🏷️ Jenis administratif dan tampilan

| `jenis` pada tingkat kabupaten | Jumlah input kanonis | Label tampilan |
|---|---:|---|
| `kabupaten` | 415 | Kabupaten |
| `kota` | 93 | Kota |
| `kabupaten_administrasi` | 1 | Kabupaten Administrasi |
| `kota_administrasi` | 5 | Kota Administrasi |

Bogor direpresentasikan oleh `62131001` (kabupaten) dan `62131019` (kota) di bawah `6213` (Jawa Barat). Keduanya mempertahankan `nama: "Bogor"`; kesamaan nama bukan ID duplikat. Gunakan `jenis` untuk label dan `id` sebagai nilai pilihan. UI mengelompokkan opsi menurut jenis administratif dan menjaga ID lintas bahasa. `level: kabupaten` meliputi kabupaten dan kota. Kecamatan mencakup distrik, kapanewon dan kemantren; istilah lokal desa juga dipertahankan. Lihat [types](../src/core/types.ts) untuk enum.

Kandidat lokal saat ini `v1.0.1-canonical.5`, belum rilis disetujui. Simpan artefak immutable sebelumnya secara eksternal untuk rollback. Sebanyak 7.838 berkas JSON wilayah kanonis dan 3 registry tetap menjadi input sumber; representasi turunan memang berbeda dari sumber kanonis. Jangan menggunakan migrasi SQL atau menganggap `dist/` sebagai basis data. Lihat [cakupan saat ini](DATA-QUALITY.md) untuk atribut non-null dan perbedaan baseline resmi yang belum selesai.

## 📦 Format turunan dan status review

Penyimpanan kanonis dan unduhan rilis adalah representasi berbeda. JSON/CSV/NDJSON merupakan artefak immutable hasil build. XLSX browser diturunkan dari CSV terverifikasi, berisi sel teks dan metadata rilis; tidak ditulis ke datastore. Pisahkan ID stabil dan kode resmi. Atribut yang tersedia atau dapat diekspor belum tentu terverifikasi resmi. `official_verification: pending` adalah status kandidat; `approved` membutuhkan bukti administratif yang ditinjau terikat versi/inventaris dan pin rilis tepercaya terpisah. Lihat [kualitas data](DATA-QUALITY.md) dan [Excel](../README.md#download-excel).
