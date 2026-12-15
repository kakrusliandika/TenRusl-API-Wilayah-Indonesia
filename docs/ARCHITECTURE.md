# 🏗️ Arsitektur TenRusl — skema kanonis 2

[README](../README.md) · [Referensi API](API-REFERENCE.md) · [Persiapan](SETUP.md)

## 🧠 Aliran data

```text
data/provinsi.json + data/{kabupaten,kecamatan,kelurahan}/<parent-id>.json
    + data/registry/{sources,ids,migrations}.json
    → normalize-ids / canonical validator
    → private .staging/data-*/normalized
    → immutable release generator
    → public/data/<version>/ (parent-index, search, controls, distribution)
    → storage provider + shared core (reader, cache, search, router, security)
    → Node / Worker / Pages / other adapter
    → REST v1 + public/index.html
```

Data kanonis adalah satu-satunya dataset yang dipelihara manual. Registry `sources.json` mengikat berkas dengan SHA-256 dan mencatat provenance; `ids.json` memetakan ID stabil ke kode resmi dan status saat ini; `migrations.json` mencatat bukti perubahan. Registry bukan sertifikasi penerbit pemerintah. Perpindahan induk dapat membutuhkan ID hierarkis baru dan pemetaan migrasi; jangan mendaur ulang ID diam-diam. Pemetaan ID lama bagi konsumen tidak diimplementasikan sebagai redirect HTTP.

## 📦 Susunan rilis

| Path relatif terhadap versi | Kegunaan |
|---|---|
| `provinsi/index.json` | 38 rekaman provinsi |
| `kabupaten/<provinsi_id>/index.json` | Anak per provinsi |
| `kecamatan/<provinsi_id>/<kabupaten_id>/index.json` | Anak per kabupaten/kota |
| `kelurahan/<provinsi_id>/<kabupaten_id>/<kecamatan_id>/index.json` | Anak per kecamatan |
| `search/<provinsi_id>/<level>-<n>.json` | Shard kandidat |
| `search/catalog.json` | Signature Bloom trigram, inventaris shard |
| `meta.json`, `manifest.json`, `checksum.json` | Versi, jumlah, inventaris dan digest persis |
| `tree.json`, `download/` | Objek distribusi hasil build |

Detail menyelesaikan prefix induk dan mencari ID pada daftar sama, tanpa berkas per entitas. Search memakai signature trigram konservatif untuk menyaring kandidat, ranking eksak berbatas dan pemecah seri ID deterministik. Kueri sangat pendek/umum dapat mengunjungi banyak shard; batas melindungi runtime. Cache terisolasi berdasarkan versi dan pin; hasil search kanonis dapat digunakan lintas bahasa, sementara representasi respons mempertahankan identitas bahasa. Katalog checksum dan payload diperiksa ketika reader memuatnya. Tidak ada cache memori bersama lintas instance.

## ⚙️ Runtime dan batas kepercayaan

`src/core/types.ts` dan `validator.ts` mengelola kontrak kanonis. `config.ts` mengelola batas, versi dan parsing lingkungan. `data-reader.ts` menangani storage/integritas; `search.ts` ranking; `router.ts` URL kanonis/alias; `response.ts` serialisasi dan cache; `security.ts` CORS, header, rate, proxy trust dan pembatalan. Adapter menyediakan read/exists/open, bukan logika bisnis terpisah. Node membatasi filesystem; Worker memakai ASSETS dan snapshot routing origin HTTPS tervalidasi. Vercel/Netlify memakai origin data. Paket Pages/Worker mengecualikan objek distribusi terlalu besar.

`TENRUSL_RELEASE_CHECKSUM_SHA256` yang ditinjau independen mengikat byte persis `checksum.json` ke deployment. Production/edge menolak pin hilang atau salah format. Reader memeriksa katalog, versi/skema/layout metadata dan digest objek. Katalog terpin dapat di-memoize per instance; bypass dan readiness membaca ulang. Pin kandidat yang dihitung sendiri membuktikan konsistensi, bukan provenance resmi atau otorisasi rilis.

GET download memakai preflight SHA-256 penuh lalu verifikasi blok tetap 256 KiB selama streaming. HEAD terpin memakai metadata inventaris terautentikasi dan probe keberadaan, tanpa membaca penuh payload; HEAD development tanpa pin tetap preflight. HEAD tidak memverifikasi byte payload saat itu secara independen. Respons sukses tidak dibentuk bila preflight/blok pertama korup. Mutasi setelahnya menghentikan stream; client wajib membuang output parsial dan memverifikasi digest akhir. Ini menukar I/O origin dan latensi byte pertama dengan integritas. `/api/v1/health` adalah kesiapan berdasarkan sampel, bukan pemeriksaan integritas mendalam atau endpoint liveness terpisah. Validasi offline penuh memeriksa semua objek; monitor ketersediaan independen.

Host aplikasi menolak akses `/data/` dan routing distribusi; origin HTTPS immutable terpisah dapat menyajikan distribusi dengan kuota CDN sendiri. Byte origin diperiksa terhadap rilis lokal terpin saat packaging dan smoke deployment. CORS bukan autentikasi. Limiter berbobot per instance; WAF/CDN dan batas global adalah tanggung jawab deployment. Lihat [kebijakan keamanan](../SECURITY.md).

Portal dihasilkan dari 28 halaman JSON, shell bersama, kamus ID/EN/AR. CSS/JS/SVG lokal menggunakan inventaris eksak dan CSP; RTL memakai properti logis. `npm run frontend:build` menghasilkan ulang HTML, katalog, OpenAPI, sitemap, manifest dan inventaris; `npm run frontend:check` menolak drift. Hierarki read-only tidak memerlukan SQL/ORM.

## ☁️ Status penerapan

Node HTTP lokal dan adapter edge simulasi telah diuji selama perbaikan. Node 24 native, cakupan Vitest, browser, Cloudflare, Docker, CI terhost dan distribusi live masih menjadi gerbang penerimaan. Lihat [gerbang pengembangan](DEVELOPMENT.md). Ketersediaan adapter bukan jaminan dukungan produksi.

## 🛡️ Batas data dan publikasi

```mermaid
flowchart LR
  A[Bukti resmi dan manifest yang ditinjau] --> B[Normalisasi dan perbandingan]
  B --> C[Simulasi patch atribut dan konflik]
  C --> D[Persetujuan operator dan cadangan]
  D --> E[JSON kanonis dan registry]
  E --> F[Builder rilis privat]
  F --> G[Manifest dan checksum persis]
  G --> H[Review independen dan pengujian]
  H --> I[Distribusi immutable]
  I --> J[Reader bersama terpin]
  J --> K[API dan portal hasil build]
```

Lookup kode resmi, bukti atribut kode pos, cakupan satuan lokal dan artefak kualitas merupakan ekstensi lookup berversi opsional, bukan level Kemendagri kelima. Registry kanonis mengontrol identitas, provenance dan migrasi; `rukun_warga` memuat RT bersarang bertipe. Reader memeriksa induk, ID dan digest. Runtime tidak menulis data kanonis atau distribusi immutable. Search/cache per instance; WAF ingress adalah kebutuhan operasional, tidak tersirat oleh limiter fallback. Lihat [basis data](DATABASE.md), [kualitas](DATA-QUALITY.md), [penerapan](DEPLOYMENT.md).

## 🗂️ Sumber dan hasil build

| Input yang dilacak | Output hasil build |
|---|---|
| `frontend/pages/`, `frontend/shell.html`, `frontend/assets/`, `frontend/favicon.svg` | HTML `public/`, aset statis, manifest, sitemap |
| `src/core/`, `adapters/`, `tsconfig.json` | `dist/` Node/transport bersama dan Worker hasil kompilasi |
| `docs/openapi.yaml`, `src/core/i18n.ts`, `CHANGELOG.md` | Katalog, OpenAPI, changelog dan `src/core/frontend-inventory.ts` |
| `data/`, registry dan script rilis | Kandidat `.staging/`, `public/data/<version>/` dan paket deployment |

`npm run frontend:build` menyiapkan inventaris sebelum kompilasi. `frontend:check` read-only. Beranda tidak memuat Playground; controller Playground dan Unduhan memakai API same-origin. `frontend/site.json` mempertahankan canonical origin null hingga domain publik ditinjau. ZIP sumber memakai daftar izin eksak; ZIP/output deployment adalah produk berbeda. Jangan lacak artefak hasil build atau `.env` lokal.

Aplikasi `1.0.1`, awalan `/api/v1`, skema `2`, dataset pengembangan `v1.0.1-canonical.5` adalah identitas independen. Kandidat belum disetujui. Perubahan OpenAPI, dataset atau byte yang dicakup checksum rilis memerlukan versi immutable baru. Perubahan khusus portal (termasuk changelog) memerlukan build ulang frontend dan paket deployment, bukan overwrite byte dataset lama.

## 📊 Ekspor browser dan kebaruan rilis

```mermaid
flowchart TD
    A[Metadata aktif] --> B[Ambil CSV rilis]
    B --> C[Validasi versi ukuran SHA-256 dan hierarki]
    C --> D[Filter cakupan dan tingkatan]
    D --> E[Periksa rilis aktif]
    E --> F[Buat worksheet OOXML dan ZIP]
    F --> G[Periksa ulang versi dan digest representasi]
    G --> H[Simpan XLSX di browser]
```

`frontend/assets/js/excel.js` dimuat saat diperlukan di Unduhan; `app.js` berbagi status rilis aktif dan client API. Tidak ada rute XLSX server atau penulisan basis data. Web Crypto lokal, sel teks, pembatalan kooperatif dan kompresi XML inkremental mempertahankan model integritas; fallback ZIP store dapat memakai memori lebih besar. Tautan GitHub didefinisikan sekali di `frontend/shell.html` menggunakan sprite SVG lokal. Keduanya berbagi inventaris aset hasil build lintas adapter.
