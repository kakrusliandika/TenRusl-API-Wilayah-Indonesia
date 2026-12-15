<a name="top"></a>

<p align="center">
  <img src="frontend/assets/logo.svg" width="112" height="112" alt="Logo TenRusl API Wilayah Indonesia">
</p>

<h1 align="center">TenRusl API Wilayah Indonesia</h1>

<p align="center"><strong>Seluruh Indonesia. Dalam satu API.</strong></p>
<p align="center">REST API wilayah administratif Indonesia · JSON Native · Cloudflare First · Excel XLSX</p>

<p align="center">
  <a href="package.json"><img alt="Versi 1.0.1" src="https://img.shields.io/badge/version-1.0.1-2563eb?style=flat-square"></a>
  <a href="docs/API-REFERENCE.md"><img alt="REST API v1" src="https://img.shields.io/badge/REST_API-v1-0891b2?style=flat-square"></a>
  <a href="docs/DATABASE.md"><img alt="JSON schema 2" src="https://img.shields.io/badge/JSON_schema-2-334155?style=flat-square&amp;logo=json&amp;logoColor=white"></a>
  <a href="package.json"><img alt="TypeScript 5.9.3" src="https://img.shields.io/badge/TypeScript-5.9.3-3178C6?style=flat-square&amp;logo=typescript&amp;logoColor=white"></a>
  <a href="package.json"><img alt="Node.js 24.x" src="https://img.shields.io/badge/Node.js-24.x-339933?style=flat-square&amp;logo=nodedotjs&amp;logoColor=white"></a>
  <a href="LICENSE"><img alt="Lisensi perangkat lunak MIT" src="https://img.shields.io/badge/License-MIT-64748b?style=flat-square"></a>
</p>
<p align="center">
  <a href="wrangler.jsonc"><img alt="Cloudflare Workers and Pages adapters" src="https://img.shields.io/badge/Cloudflare-Workers%20%26%20Pages-F38020?style=flat-square&amp;logo=cloudflare&amp;logoColor=white"></a>
  <a href="Dockerfile"><img alt="Docker support" src="https://img.shields.io/badge/Docker-Container-2496ED?style=flat-square&amp;logo=docker&amp;logoColor=white"></a>
  <a href="vitest.config.ts"><img alt="Vitest and V8 tooling" src="https://img.shields.io/badge/Testing-Vitest%20%2B%20V8-6E9F18?style=flat-square&amp;logo=vitest&amp;logoColor=white"></a>
  <a href=".github/workflows/ci.yml"><img alt="Alur CI kandidat" src="https://img.shields.io/badge/GitHub_Actions-Candidate-2088FF?style=flat-square&amp;logo=githubactions&amp;logoColor=white"></a>
  <a href="#download-excel"><img alt="Ekspor Excel XLSX di browser" src="https://img.shields.io/badge/Excel-XLSX-217346?style=flat-square"></a>
  <a href="docs/DATA-QUALITY.md"><img alt="Kandidat rilis, belum disetujui untuk produksi" src="https://img.shields.io/badge/Release-Candidate-d97706?style=flat-square"></a>
</p>

<p align="center">
  <a href="#instalasi-dan-quick-start">🚀 Mulai</a> &nbsp;·&nbsp;
  <a href="#api-reference">📖 API</a> &nbsp;·&nbsp;
  <a href="#download-excel">📊 Excel</a> &nbsp;·&nbsp;
  <a href="#deployment">☁️ Penerapan (deployment)</a> &nbsp;·&nbsp;
  <a href="#kontribusi">🤝 Kontribusi</a>
</p>

---

TenRusl adalah REST API **read-only** untuk mengintegrasikan data provinsi, kabupaten/kota, kecamatan, dan desa/kelurahan Indonesia ke dalam aplikasi web, mobile, backend, maupun sistem informasi. Data disimpan sebagai JSON berversi; tidak diperlukan database server atau ORM. Portal dokumentasi, Playground dan pusat unduhan Excel disertakan untuk menjelajahi serta mengekspor data secara interaktif, tanpa backend tambahan untuk XLSX.

> **Status rilis:** kandidat pengembangan `v1.0.1-canonical.5`. Implementasi tersedia, tetapi rekonsiliasi data resmi dan persetujuan produksi independen belum selesai. Badge di atas menunjukkan teknologi dan konfigurasi repository, bukan klaim hasil CI, coverage atau uptime. Domain publik belum ditetapkan.

<a name="daftar-isi"></a>

## 📑 Daftar isi

- [🧭 Gambaran umum](#overview)
- [✨ Fitur utama](#fitur-utama)
- [🛠️ Tumpukan teknologi](#technology-stack)
- [🗂️ Dataset dan kualitas data](#dataset-dan-kualitas-data)
- [🏗️ Arsitektur](#arsitektur)
- [📁 Struktur dan kebijakan repository](#struktur-dan-kebijakan-repository)
- [🚀 Instalasi dan mulai cepat](#instalasi-dan-quick-start)
- [⚙️ Konfigurasi lingkungan](#environment)
- [🔄 Alur kerja pengembangan dan pembangunan data](#workflow-development-dan-build-data)
- [📡 Referensi API](#api-reference)
- [💻 Contoh integrasi](#contoh-integrasi)
- [🔒 Kesalahan, cache dan keamanan](#errors-cache-dan-security)
- [🖥️ Penjelajah web](#web-explorer)
- [📦 Unduhan dan integritas](#download-dan-integritas)
  - [📊 Excel XLSX per wilayah](#download-excel)
- [🧪 Pengujian, cakupan dan performa](#testing-coverage-dan-performance)
- [🔁 CI/CD dan gerbang mutu](#cicd-dan-quality-gates)
- [☁️ Penerapan (deployment)](#deployment)
- [🛡️ Persetujuan staging dan pemulihan](#staging-approval-dan-rollback)
- [🔧 Pemecahan masalah](#troubleshooting)
- [🤝 Kontribusi](#kontribusi)
- [📚 Dokumentasi](#dokumentasi)
- [📜 Sumber data dan lisensi](#sumber-data-dan-lisensi)
- [🗺️ Peta jalan](#roadmap)

<a name="overview"></a>

## 🧭 Gambaran umum

TenRusl menyediakan hierarki wilayah administratif Indonesia sebagai data JSON versioned dan REST API read-only. Dataset canonical dapat diaudit langsung tanpa SQL, ORM atau database server. Aplikasi mengonsumsi snapshot immutable dengan verifikasi schema, inventory, checksum dan relasi. Shared core digunakan oleh runtime adapters untuk menjaga kontrak API konsisten. Web Explorer merupakan portal dokumentasi dan eksplorasi API yang dihasilkan dari source HTML/JSON/CSS/JS lokal; bukan dashboard CRUD.

| Identitas | Nilai |
|---|---|
| Aplikasi | `1.0.1` |
| Awalan API | `/api/v1` |
| Skema kanonis | `2` |
| Kandidat dataset pengembangan | `v1.0.1-canonical.5` |
| Dataset produksi | Versi eksplisit yang disetujui secara independen, belum ditetapkan |
| Lisensi kode sumber | MIT (lihat [LICENSE](LICENSE)) |
| Domain publik | Belum dikonfirmasi; canonical origin tetap null |

**Cocok untuk:** formulir alamat bertingkat, sistem informasi geografis, referensi master data, pencarian wilayah, integrasi data statistik, serta validasi kode wilayah. Aplikasi pengguna dapat menggunakan ID internal yang stabil dan menyimpan kode Kemendagri/BPS secara terpisah.

Versi aplikasi, prefix API, versi schema, dan versi dataset adalah empat identitas berbeda. Lihat [panduan setup](docs/SETUP.md) untuk mulai menjalankan kandidat lokal.

<a name="fitur-utama"></a>

## ✨ Fitur utama

| Area | Fitur dan kemampuan |
|---|---|
| 🗺️ Hierarki | Provinsi → kabupaten/kota → kecamatan/distrik → desa/kelurahan |
| 📡 API | GET/HEAD/OPTIONS, list/detail, English aliases, scoped search, JSON error contract |
| ℹ️ Metadata | Versi aktif, health, kualitas data, provenance dan ketersediaan release |
| 🆔 Identitas | ID string 4/8/12/16 digit; kode Kemendagri dan BPS terpisah |
| 🔍 Lookup | Pencarian kode Kemendagri, kode pos terverifikasi dan RT/RW nested sesuai ketersediaan release |
| 📦 Distribusi | JSON, CSV, NDJSON, SHA-256, Content-Digest dan Repr-Digest |
| 📊 Excel | XLSX asli di browser, nasional/per provinsi/per kabupaten atau kota/per kecamatan/per desa atau kelurahan, filter level, metadata dan pembatalan |
| 🐙 GitHub | Tautan repository resmi di shared header setelah pengaturan tema |
| ⚡ Performa | Cache berbatas, search shards, concurrency dan streaming |
| 🔒 Keamanan | Trusted ingress, weighted rate limit, CSP, CORS, immutable checksum pin |
| 🖥️ Frontend | 28 route, ID/EN/AR, RTL, light/dark/system, docs navigation, Playground dan Unduhan |
| ☁️ Runtime | Node, Cloudflare Workers/Pages, Bun, Deno, Vercel, Netlify; Docker untuk self-hosted/providers |
| 🧪 Kualitas | Validasi canonical, unit/integration test, browser matrix, load runner, CI evidence |

Keberadaan implementasi tidak membuktikan seluruh runtime dan browser telah lulus acceptance. Endpoint extension memerlukan pin dan artifact yang sesuai; `503` adalah status unavailable, bukan data kosong.

<a name="technology-stack"></a>

## 🛠️ Tumpukan teknologi

| Lapisan | Teknologi |
|---|---|
| Bahasa pemrograman | TypeScript (ES2022/NodeNext), JavaScript modules |
| Data | JSON Native, registry, parent-index, search shards |
| Backend | Core API bersama kompatibel Fetch, transport/penyimpanan khusus runtime |
| Frontend | Generator statis, HTML semantik, properti logis CSS, JavaScript native, SVG lokal |
| Excel | Web Crypto SHA-256 native, parser CSV, XML/ZIP OOXML, CompressionStream dengan fallback ZIP store |
| Spesifikasi | Sumber OpenAPI 3.1 (`docs/openapi.yaml`) |
| Edge | Wrangler, binding ASSETS Worker/Pages, origin distribusi HTTPS terpisah |
| Runtime native | Node.js 24.x; adapter Bun dan Deno; Docker + Nginx opsional |
| Pengujian | Vitest, cakupan V8, Python Playwright (Chromium/Firefox/WebKit), benchmark HTTP native |
| Toolchain | npm 11–12, exact package-lock, CI Node 24.22.3/npm 12.0.1 |

Tidak ada kebutuhan menambah database SQL atau framework UI besar untuk data read-only ini. Perubahan dependency memerlukan review lockfile dan install-script policy.

<a name="dataset-dan-kualitas-data"></a>

## 🗂️ Dataset dan kualitas data

Inventaris canonical pada source `v1.0.1-canonical.5`, bukan hasil sensus atau verifikasi pemerintah terbaru:

| Tingkatan | Rekaman | ID |
|---|---:|---|
| Provinsi | 38 | 4 digit |
| Kabupaten/kota | 514 | 8 digit |
| Kecamatan/distrik | 7.285 | 12 digit |
| Desa/kelurahan | 83.763 | 16 digit |
| **Total** | **91.600** | String |

| Jenis kabupaten/kota | Record |
|---|---:|
| `kabupaten` | 415 |
| `kota` | 93 |
| `kabupaten_administrasi` | 1 |
| `kota_administrasi` | 5 |

### Kelengkapan atribut opsional

| Atribut | Terisi | Total | Kelengkapan | Belum terisi |
|---|---:|---:|---:|---:|
| Kode BPS kecamatan | 1.211 | 7.285 | 16,62% | 6.074 |
| Kode BPS desa/kelurahan | 522 | 83.763 | 0,62% | 83.241 |
| Luas wilayah kecamatan | 1.755 | 7.285 | 24,09% | 5.530 |
| Luas wilayah desa/kelurahan | 906 | 83.763 | 1,08% | 82.857 |
| Kode pos desa/kelurahan | 83.763 | 83.763 | 100% | 0 |
| Desa/kelurahan dengan RW | 429 | 83.763 | 0,51% | 83.334 |
| Logo wilayah | 0 | 91.600 | 0% | 91.600 |

Total objek RW: **2.895**; sebagian daftar RW masih parsial. Kode pos terisi secara struktural, tetapi belum memiliki verified attestation dalam laporan sebelumnya. Karena itu, endpoint pencarian kode pos yang mensyaratkan attestation dapat mengembalikan nol kecocokan. Baseline eksternal jumlah desa masih berbeda satu. `null` berarti data belum diketahui/tersedia; `[]` bukan otomatis bukti bahwa suatu wilayah tidak memiliki data. Luas menggunakan meter persegi (m²), bukan km². Jumlah di atas merupakan inventaris repository, bukan statistik nasional resmi terkini.

Gunakan `npm run data:report` untuk memperoleh laporan aktual dari checkout Anda. Baca [Kualitas data](docs/DATA-QUALITY.md) untuk metode rekonsiliasi, provenance dan status per-field.

ID dan nama canonical tidak diubah untuk tampilan. Contoh `62131001` Kabupaten Bogor dan `62131019` Kota Bogor memiliki nama `Bogor` yang sama, tetapi kind dan ID berbeda. `level=kabupaten` mencakup keduanya. Jangan join berdasarkan nama saja, cast ID ke number, atau derive kode resmi dari ID.

<a name="arsitektur"></a>

## 🏗️ Arsitektur

```mermaid
flowchart TD
    E[Reviewed official evidence] --> R[Compare and dry-run enrichment]
    R --> D[JSON kanonis dan registry]
    D --> V[Validate ID, schema, relations]
    V --> B[Private immutable release build]
    B --> M[Manifest and SHA-256 catalog]
    M --> A[Independent review and approved pin]
    A --> S[Versioned release and distribution origin]
    S --> C[Shared reader, cache, search, security, router]
    C --> N[Node / Worker / Pages / Bun / Deno / remote adapters]
    N --> API[REST API v1]
    F[Frontend JSON, shell, CSS, JS, SVG, OpenAPI] --> G[Deterministic frontend generator]
    G --> W[Generated HTML portal]
    API --> W
    API --> U[Konsumen eksternal]
    W -->|CSV terverifikasi| X[Excel XLSX di browser]
```

Source canonical adalah satu sumber data yang dipelihara; runtime tidak menulis record. Registry memuat stable identity, migration dan provenance. Snapshot berisi parent lists, search catalog/shards, metadata, manifest, checksum dan distribution/lookup artifacts. Reader memvalidasi payload terhadap katalog; production/edge memerlukan pin independen untuk katalog itu sendiri. GET download melakukan preflight file lengkap lalu verifikasi blok transfer; HEAD terpin menggunakan inventory terautentikasi dan pemeriksaan keberadaan objek. Health hanya sampled readiness. Cache per instance; ingress/global limits harus disediakan operator. Lihat [Arsitektur](docs/ARCHITECTURE.md) dan [Basis data](docs/DATABASE.md).

<a name="struktur-dan-kebijakan-repository"></a>

## 📁 Struktur dan kebijakan repository

```text
TenRusl-API-Wilayah-Indonesia/
├── .github/workflows/ci.yml
├── adapters/                  # adapter runtime dan panduan platform
├── config/                    # contoh Nginx
├── data/                      # sumber kanonis (dilacak Git)
│   ├── provinsi.json
│   ├── kabupaten/
│   ├── kecamatan/
│   ├── kelurahan/
│   └── registry/              # identitas, migrasi, sumber
├── docs/                      # Markdown teknis dan sumber OpenAPI
├── frontend/                  # sumber website (dilacak Git)
│   ├── assets/                # logo, ikon, bendera, CSS, JS
│   ├── pages/                 # 28 sumber halaman JSON
│   ├── favicon.svg
│   ├── shell.html
│   └── site.json
├── scripts/                   # validasi, build, packaging, gerbang
├── src/core/                  # mesin API bersama
├── tests/                     # unit, integrasi, browser, performa
├── .env.example
├── .gitignore
├── .dockerignore
├── package.json
├── package-lock.json
├── tsconfig.json
├── vitest.config.ts
├── Dockerfile
├── docker-compose.yml
├── wrangler.jsonc
├── deno.json
├── vercel.json
├── netlify.toml
├── fly.toml
├── railway.json
├── render.yaml
├── SECURITY.md
├── CHANGELOG.md
├── LICENSE
└── README.md
```

Berkas hasil pembangunan lokal (tidak dilacak Git): `public/`, `dist/`, `src/core/frontend-inventory.ts`, `.staging/`, coverage, cache penyedia dan `node_modules/`. Abaikan `.env` dan kredensial. Pertahankan `data/` dan `frontend/`. ZIP kode sumber tidak memuat hasil build; distribusi npm dan artefak deployment dapat memuat berkas hasil kompilasi yang diperlukan. Jalankan `npm run package:source` untuk menghasilkan ZIP sumber sesuai daftar izin di `.staging/source-release/`.

Jika migrasi dari source lama, cadangkan snapshot dan aset manual, kemudian pastikan `frontend/assets/` dan `frontend/favicon.svg` berisi aset sumber. Jangan hapus `public/` sebelum mencadangkan artifact rollback yang disetujui. Arsipkan `docs/audit-laporan.md`, `docs/audit-report.md`, `docs/refactor-report.md` di luar source aktif. `.gitignore` tidak otomatis menghapus file dari Git index:

```powershell
git ls-files -- public dist .env src/core/frontend-inventory.ts
git rm -r --cached --ignore-unmatch public dist
git rm --cached --ignore-unmatch .env src/core/frontend-inventory.ts
git status
```

Perintah tersebut hanya menghapus entry Git index, bukan file lokal atau riwayat Git. Review sebelum commit. Rotasi credential yang pernah terekspos. Jangan reset/hapus canonical data untuk membersihkan output build. Lihat [.gitignore](.gitignore), [.dockerignore](.dockerignore) dan [panduan pengembangan](docs/DEVELOPMENT.md).

<a name="instalasi-dan-quick-start"></a>

## 🚀 Instalasi dan mulai cepat

### Prasyarat

Siapkan Git, Node.js 24.x, dan npm 11–12. CI menggunakan Node 24.22.3 dan npm 12.0.1; ikuti `engines` serta lockfile. Python/Playwright dan Docker/Bun/Deno hanya diperlukan untuk gate terkait. Jalankan perintah dari root project; jangan bypass dependency policy. Panduan ini mengasumsikan clone yang berisi source kumulatif terbaru. URL repository mengikuti `package.json`; akses remote bergantung pada ketersediaan dan izin repository.

### ⌨️ Windows PowerShell

Buka VS Code → Terminal → New Terminal, pilih PowerShell. Jalankan dari direktori induk tempat proyek akan disimpan (misalnya `C:\laragon\www`); jika repository sudah tersedia, lewati langkah clone dan masuk ke root proyek.


```powershell
git clone https://github.com/kakrusliandika/TenRusl-API-Wilayah-Indonesia.git
Set-Location TenRusl-API-Wilayah-Indonesia
node -v
npm -v
npm ci --include=dev --strict-peer-deps --engine-strict --strict-allow-scripts --legacy-peer-deps=false --force=false
if ($LASTEXITCODE -ne 0) { throw 'Dependency install failed' }
npm run frontend:build
if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed' }
npm run validate:canonical
if ($LASTEXITCODE -ne 0) { throw 'Canonical validation failed' }
$env:NODE_ENV = 'development'
$env:HOST = '127.0.0.1'
$env:PORT = '3000'
$env:TENRUSL_DATA_VERSION = 'v1.0.1-canonical.5'
Remove-Item Env:TENRUSL_RELEASE_CHECKSUM_SHA256 -ErrorAction SilentlyContinue
npm run data:prepare-candidate -- --version $env:TENRUSL_DATA_VERSION
if ($LASTEXITCODE -ne 0) { throw 'Candidate preparation failed' }
npm run data:validate-shards -- --version $env:TENRUSL_DATA_VERSION
if ($LASTEXITCODE -ne 0) { throw 'Invalid candidate' }
# Pin lokal untuk menguji extension dan Excel; BUKAN approval production.
$env:TENRUSL_RELEASE_CHECKSUM_SHA256 = (Get-FileHash "public/data/$env:TENRUSL_DATA_VERSION/checksum.json" -Algorithm SHA256).Hash.ToLowerInvariant()
npm run data:validate-shards -- --version $env:TENRUSL_DATA_VERSION --sha256 $env:TENRUSL_RELEASE_CHECKSUM_SHA256
if ($LASTEXITCODE -ne 0) { throw 'Invalid local test pin' }
npm run dev
```

### ⌨️ Linux/macOS Bash

```bash
set -e
git clone https://github.com/kakrusliandika/TenRusl-API-Wilayah-Indonesia.git
cd TenRusl-API-Wilayah-Indonesia
node -v
npm -v
npm ci --include=dev --strict-peer-deps --engine-strict --strict-allow-scripts --legacy-peer-deps=false --force=false
npm run frontend:build
npm run validate:canonical
export NODE_ENV=development HOST=127.0.0.1 PORT=3000 TENRUSL_DATA_VERSION=v1.0.1-canonical.5
unset TENRUSL_RELEASE_CHECKSUM_SHA256
npm run data:prepare-candidate -- --version "$TENRUSL_DATA_VERSION"
npm run data:validate-shards -- --version "$TENRUSL_DATA_VERSION"
# Pin lokal untuk testing saja.
export TENRUSL_RELEASE_CHECKSUM_SHA256="$(node -p "require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync('public/data/'+process.env.TENRUSL_DATA_VERSION+'/checksum.json')).digest('hex')")"
npm run data:validate-shards -- --version "$TENRUSL_DATA_VERSION" --sha256 "$TENRUSL_RELEASE_CHECKSUM_SHA256"
npm run dev
```

`data:prepare-candidate` membuat kandidat lokal default jika belum ada, atau memvalidasi snapshot yang sudah tersedia. Perintah ini tidak menimpa snapshot immutable dan tidak memberi persetujuan production. Snapshot historis yang hilang harus dipulihkan dari artifact sebelumnya. Jika validasi gagal, periksa versi, checksum, dan perubahan sumber; jangan menimpa versi yang sama.

### ▶️ Jalankan dan buka aplikasi

Buka halaman berikut setelah server siap:

| Halaman | URL lokal |
|---|---|
| 🏠 Beranda | `http://localhost:3000/` |
| 📚 Dokumentasi | `http://localhost:3000/docs/` |
| 🧩 Playground | `http://localhost:3000/playground/` |
| 📥 Unduhan | `http://localhost:3000/downloads/` |
| 🩺 Kesehatan API | `http://localhost:3000/api/v1/health` |

Jalankan smoke test berikut dari terminal kedua:

```bash
curl --fail-with-body http://127.0.0.1:3000/api/v1/health
curl --fail-with-body http://127.0.0.1:3000/api/v1/provinsi/6201
```

Pada Windows gunakan `curl.exe` (bukan alias PowerShell). Hentikan server dengan Ctrl+C. Untuk menjalankan hasil kompilasi setelah validasi kandidat, gunakan `npm run build` lalu `npm start`. Gunakan Node 24 dengan npm yang kompatibel. Lihat panduan lengkap: [Persiapan](docs/SETUP.md).

<a name="environment"></a>

## ⚙️ Konfigurasi lingkungan

Gunakan environment variable pada shell saat menjalankan script. Node membaca `.env` melalui `--env-file-if-exists`, dengan environment proses sebagai prioritas. Script dan runtime lain mungkin tidak membaca `.env` otomatis; ekspor variabel yang dibutuhkan secara eksplisit. Checkout untuk quality gate dan source packaging harus bebas secret lokal.

Untuk menggunakan template lokal, salin hanya jika `.env` belum tersedia:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

```bash
[ -f .env ] || cp .env.example .env
```

Gunakan `NODE_ENV=development` dan `TENRUSL_DATA_VERSION=v1.0.1-canonical.5` untuk kandidat lokal. Jangan isi pin produksi dengan checksum lokal, dan jangan commit `.env`.

| Variabel | Default / requirement |
|---|---|
| `NODE_ENV`, `PORT`, `HOST` | development, port 3000; set HOST=127.0.0.1 untuk loopback lokal |
| `TENRUSL_VERSION` | 1.0.1 |
| `TENRUSL_DATA_VERSION` | `v1.0.1-canonical.5` lokal; versi eksplisit wajib untuk production/edge |
| `TENRUSL_RELEASE_CHECKSUM_SHA256` | kosong hanya di development/test tanpa pin; pin lokal valid untuk tes Excel/extension; production/edge wajib pin lowercase 64-hex yang disetujui independen |
| `TENRUSL_PUBLIC_DIR`, `TENRUSL_DATA_DIR` | `./public`, derived `public/data/<version>` |
| `TENRUSL_ASSET_ORIGIN` | kosong secara lokal; origin HTTPS tervalidasi eksplisit untuk packaging edge/jarak jauh |
| `TENRUSL_CACHE_ENABLED`, `TENRUSL_CACHE_TTL` | true, 3600 seconds |
| `TENRUSL_CACHE_MAX_SIZE`, `TENRUSL_CACHE_MAX_BYTES` | 1000 entries, 33554432 bytes (32 MiB) |
| `TENRUSL_MAX_QUERY_LENGTH`, `TENRUSL_MAX_SEARCH_RESULTS` | 100, 50 |
| `TENRUSL_CORS_ENABLED`, `TENRUSL_CORS_ORIGINS` | true, wildcard without credentials |
| `TENRUSL_RATE_LIMIT_ENABLED`, `TENRUSL_RATE_LIMIT_MAX_REQUESTS` | true, 100 weighted units |
| `TENRUSL_RATE_LIMIT_WINDOW_MS`, `TENRUSL_RATE_LIMIT_MAX_ENTRIES` | 60000 ms, 10000 identities |
| `TENRUSL_SEARCH_CONCURRENCY`, `TENRUSL_DOWNLOAD_CONCURRENCY`, `TENRUSL_LOOKUP_CONCURRENCY` | 2, 2, 4 |
| `TENRUSL_REQUEST_TIMEOUT_MS`, `TENRUSL_DOWNLOAD_TIMEOUT_MS` | 15000, 120000 |
| `TENRUSL_TRUSTED_PROXY_CIDRS` | kosong; hanya peer tepercaya aktual |

Lihat [.env.example](.env.example) dan [config.ts](src/core/config.ts). Konfigurasi edge dapat memiliki batas cache berbeda. Untuk menguji ekstensi terpin **secara lokal** setelah validasi, atur digest dalam shell yang sama dengan server:

```powershell
$env:TENRUSL_RELEASE_CHECKSUM_SHA256 = (Get-FileHash "public/data/$env:TENRUSL_DATA_VERSION/checksum.json" -Algorithm SHA256).Hash.ToLowerInvariant()
npm run data:validate-shards -- --version $env:TENRUSL_DATA_VERSION --sha256 $env:TENRUSL_RELEASE_CHECKSUM_SHA256
```

```bash
export TENRUSL_RELEASE_CHECKSUM_SHA256="$(node -p "require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync('public/data/'+process.env.TENRUSL_DATA_VERSION+'/checksum.json')).digest('hex')")"
npm run data:validate-shards -- --version "$TENRUSL_DATA_VERSION" --sha256 "$TENRUSL_RELEASE_CHECKSUM_SHA256"
```

Restart server setelah mengubah environment. Digest lokal hanya untuk pengujian; jangan mengambil kepercayaan produksi dari origin yang hendak divalidasi. Ekstensi lookup tanpa pin dapat mengembalikan 503 sesuai desain.

<a name="workflow-development-dan-build-data"></a>

## 🔄 Alur kerja pengembangan dan pembangunan data

```bash
npm run frontend:build
npm run frontend:check
npm run lint
npm run typecheck
npm run build
npm run validate:canonical
npm run data:report
```

`frontend:build` menghasilkan dan memeriksa 28 rute, CSS/JS/SVG, katalog, OpenAPI, manifest, sitemap dan inventaris. `frontend:check` hanya baca. Build menghasilkan Node dan Worker; perubahan CSS/JS sumber memerlukan regenerasi. Jangan overwrite hasil build secara manual. `data:report` mengukur kelengkapan dan attestation secara terpisah. Setelah mengubah Markdown `CHANGELOG.md`, jalankan ulang generator karena riwayat tersebut ditampilkan di portal. Perubahan byte yang tercakup checksum snapshot (termasuk OpenAPI) memerlukan versi dataset baru. Konten portal dan changelog saja memerlukan build ulang frontend/deployment, bukan dataset baru.

### 🔀 Alur kerja Git sehari-hari

```bash
git switch main
git pull --ff-only
git switch -c docs/readme-improvement
# Edit README.md atau dokumentasi terkait.
npm run frontend:build
npm run lint
npm run typecheck
npm run test
git status --short
git diff --check
# Stage hanya file source yang telah direview.
git add -- README.md docs/ SECURITY.md CHANGELOG.md frontend/ASSETS.md ':(glob)adapters/*/README.md'
git commit -m "docs: update project documentation"
git push -u origin docs/readme-improvement
```

Contoh staging di atas berlaku jika hanya dokumentasi terkait yang diubah dan telah direview; untuk fitur, stage path source/test yang benar-benar diubah. Buat pull request ke `main`, review diff, jalankan CI, lalu merge sesuai aturan repository. Jangan commit `.env`, `public/`, `dist/`, coverage, snapshot generated, atau evidence privat.

### 🧱 Bangun kandidat baru

Apabila data canonical berubah, gunakan versi baru yang belum pernah dipublikasikan. Isi `FRESH_VERSION` dan `RELEASE_STAGE` dengan versi dan lokasi staging aktual yang dicetak generator:

```bash
npm run build:data -- --version "$FRESH_VERSION" --stage-only
npm run data:validate-shards -- --stage "$RELEASE_STAGE"
```

Tinjau kesetaraan data kanonis, bukti per atribut, lisensi sumber dan pengujian native. Hanya setelah persetujuan independen, gunakan perintah publikasi staging dalam [Panduan persiapan](docs/SETUP.md#private-candidate-and-approved-publication). Untuk penerimaan bukti, perbandingan dan simulasi pengayaan atribut, ikuti [Kualitas data](docs/DATA-QUALITY.md#reconciliation-and-enrichment). Perubahan registry harus transaksional dan ditinjau; jangan membuat metadata rekaan. Pertahankan rilis lama untuk rollback.

### 🧠 Rekonsiliasi data resmi dan pengayaan

```bash
npm run validate:canonical
npm run data:report
```

Untuk rekonsiliasi dengan referensi yang telah ditinjau, isi `REFERENCE_MANIFEST`, `REFERENCE_SHA256` dan `REFERENCE_STAGE` dengan input aktual sesuai [kebijakan data](docs/DATA-QUALITY.md#reconciliation-and-enrichment):

```bash
npm run data:fetch-reference -- --manifest "$REFERENCE_MANIFEST" --sha256 "$REFERENCE_SHA256" --approve-provenance
npm run data:compare-reference -- --reference "$REFERENCE_STAGE" --sha256 "$REFERENCE_SHA256" --require-match
npm run data:enrich -- --reference "$REFERENCE_STAGE" --sha256 "$REFERENCE_SHA256"
```

`data:enrich` secara default hanya dry-run. Tinjau perubahan field, hierarchy, evidence, hash rencana dan backup sebelum penerapan. Jangan mengisi field null dengan perkiraan. Perubahan data harus diikuti validasi canonical dan build versi kandidat baru; jangan ubah snapshot lama.

<a name="api-reference"></a>

## 📡 Referensi API

Base URL lokal: `http://127.0.0.1:3000/api/v1`. Domain publik belum ditetapkan. Hanya mendukung GET, HEAD dan OPTIONS; HEAD dan HTTP 304 tidak memiliki response body. Alias Inggris menggunakan engine yang sama. Kontrak lengkap tersedia di [Referensi API](docs/API-REFERENCE.md) dan [OpenAPI](docs/openapi.yaml).

| Path GET relatif terhadap base | Parameter / perilaku |
|---|---|
| `/`, `/meta` | Metadata aktif |
| `/health` | Kesiapan berdasarkan sampel, 200/503 |
| `/provinsi`, `/provinces` | Daftar provinsi |
| `/provinsi/:id`, `/provinces/:id` | Detail ID 4 digit |
| `/kabupaten`, `/regencies` | `provinsi_id` atau `province_id` |
| `/kabupaten/:id`, `/regencies/:id` | Detail ID 8 digit |
| `/kecamatan`, `/districts` | ID induk provinsi dan kabupaten/kota |
| `/kecamatan/:id`, `/districts/:id` | Detail ID 12 digit |
| `/kelurahan`, `/villages` | ID induk provinsi, kabupaten/kota dan kecamatan |
| `/kelurahan/:id`, `/villages/:id` | Detail ID 16 digit |
| `/search` | `q`, level, batas hasil dan cakupan induk opsional |
| `/download/json`, `/download/csv`, `/download/ndjson` | Lampiran mentah melalui streaming |
| `/lookup` | `kode_kemendagri` |
| `/kode-pos` | `kode_pos` lima digit, kecocokan dengan bukti yang ditinjau |
| `/rukun-warga`, `/rukun-warga/:id` | Daftar berdasarkan ID desa / detail RW |
| `/rukun-tetangga`, `/rukun-tetangga/:id` | Daftar berdasarkan ID RW / detail RT |
| `/data-quality`, `/versions` | Cakupan rilis terpin / versi terpin yang dikonfigurasi |
| `/openapi.json` | Dokumen OpenAPI mentah dari rilis terpin |

Endpoint list memerlukan seluruh ID induk yang sesuai. Detail menerima filter induk opsional yang cocok. `lang=id|en|ar` atau `language` menentukan bahasa; pilihan eksplisit mengungguli header/default. `cache=false` atau `cache=0` melakukan bypass cache; flag legacy `no-cache` didukung. Parameter duplikat, tidak dikenal, atau alias yang konflik ditolak. Default `q` maksimal 100 karakter dan `limit` maksimal 50; gunakan scope induk agar pencarian tidak terlalu luas. `total` adalah jumlah hasil yang dikembalikan, sedangkan `meta.matched_total` adalah jumlah kecocokan pencarian yang selesai. List tidak memiliki pagination. Nama dan jenis canonical tetap sama; label hanya untuk presentasi. Extension bergantung pada artifact yang dipin dan dapat mengembalikan 503.

Contoh respons detail sukses (ringkasan field, bukan envelope lengkap):

```json
{
  "success": true,
  "data": {
    "id": "62131019",
    "nama": "Bogor",
    "jenis": "kota",
    "provinsi_id": "6213"
  }
}
```

Respons sebenarnya juga memuat `meta`, `total`, dan seluruh field record. `data` pada list/search berbentuk array, pada detail berbentuk objek. `meta.data_version` dan header `X-TenRusl-Data-Version` mengidentifikasi release aktif. Search highlight adalah teks biasa, bukan HTML.

### Kontrak data dan parameter

| Atribut | Tipe | Keterangan |
|---|---|---|
| `id` | string | Identitas internal stabil; pertahankan leading digit dan panjang |
| `nama`, `nama_singkat_lain` | string, string[] | Nama canonical dan alias |
| `level`, `jenis` | string | Tingkatan dan jenis administratif |
| `kode_kemendagri` | string | Kode administratif resmi yang disimpan dalam canonical |
| `kode_bps` | string atau null | Kode statistik; bukan turunan otomatis dari ID |
| `provinsi_id`, `kabupaten_id`, `kecamatan_id`, `kelurahan_id` | string sesuai level | Identitas hierarki |
| `luas_wilayah_m2` | number atau null | Luas wilayah dalam meter persegi |
| `kode_pos` | string[] atau null | Data kode pos canonical desa/kelurahan |
| `rukun_warga` | array atau null | Objek RW; RT nested bergantung pada ketersediaan bukti |
| `ibu_kota`, `logo`, `dasar_hukum`, `tahun_berdiri`, `tahun_resmi` | nullable | Metadata tambahan sesuai schema |

Parameter bahasa: `lang=id`, `lang=en`, `lang=ar`. Header `X-TenRusl-Language` dan `Accept-Language` juga digunakan untuk negosiasi. Parameter `cache=false` dapat dipakai untuk bypass yang eksplisit. Untuk request bertingkat, kirim semua ID induk yang diperlukan. Jangan mengirim parameter alias dan canonical secara bersamaan.

<a name="contoh-integrasi"></a>

## 💻 Contoh integrasi

### cURL / Bash

```bash
BASE="${TENRUSL_BASE_URL:-http://127.0.0.1:3000}/api/v1"
curl --fail-with-body --max-time 15 "$BASE/provinsi/6201?lang=en"
curl --fail-with-body --max-time 15 "$BASE/kabupaten?provinsi_id=6213"
curl --fail-with-body --max-time 15 "$BASE/kecamatan?provinsi_id=6201&kabupaten_id=62011001"
curl --fail-with-body --max-time 15 "$BASE/kelurahan?provinsi_id=6201&kabupaten_id=62011001&kecamatan_id=620110012001"
curl --fail-with-body --max-time 15 "$BASE/search?q=Bogor&level=kabupaten&provinsi_id=6213&limit=10"
```

### PowerShell

```powershell
$origin = if ($env:TENRUSL_BASE_URL) { $env:TENRUSL_BASE_URL.TrimEnd('/') } else { 'http://127.0.0.1:3000' }
try {
  $result = Invoke-RestMethod -Uri "$origin/api/v1/regencies?province_id=6213&lang=id" -TimeoutSec 15
  if (-not $result.success) { throw 'API error' }
  $result.data | Select-Object id,nama,jenis
} catch {
  Write-Error $_
}
```

### JavaScript / Node.js

```javascript
const origin = (process.env.TENRUSL_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const url = new URL('/api/v1/search', origin);
url.search = new URLSearchParams({ q: 'Bogor', level: 'kabupaten', provinsi_id: '6213', limit: '10' });
const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
const body = await res.json();
if (!res.ok || !body.success) throw new Error(body.error?.code || `HTTP ${res.status}`);
for (const row of body.data) console.log(row.id, row.jenis, row.nama);
```

Pertahankan ID sebagai string. Tangani kegagalan jaringan dan respons non-JSON secara terpisah. Patuhi rate limit, timeout dan cancellation; jangan melakukan retry tanpa batas. Portal `/docs/examples/` juga berisi contoh integrasi.

### Python (standard library)

```python
import json
from urllib.parse import urlencode
from urllib.request import urlopen

base = "http://127.0.0.1:3000/api/v1"
query = urlencode({"provinsi_id": "6213", "lang": "id"})
with urlopen(f"{base}/kabupaten?{query}", timeout=15) as response:
    payload = json.load(response)
    if not payload.get("success"):
        raise RuntimeError(payload.get("error"))
    for row in payload["data"]:
        print(row["id"], row["nama"], row["jenis"])
```

### PHP (cURL)

```php
<?php
$base = 'http://127.0.0.1:3000/api/v1';
$query = http_build_query(['provinsi_id' => '6213', 'lang' => 'id']);
$ch = curl_init($base . '/kabupaten?' . $query);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 5,
    CURLOPT_TIMEOUT => 15,
]);
$raw = curl_exec($ch);
$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);
if ($raw === false || $status !== 200) {
    throw new RuntimeException('TenRusl HTTP request failed: ' . $status);
}
$payload = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
if (!$payload['success']) {
    throw new RuntimeException('TenRusl API error');
}
foreach ($payload['data'] as $region) {
    echo $region['id'] . ' ' . $region['nama'] . PHP_EOL;
}
```

PHP memerlukan ekstensi cURL. Contoh menggunakan server lokal; ganti base URL dengan endpoint staging/production yang telah disetujui saat integrasi nyata.

### Alur pemilihan alamat bertingkat

```mermaid
flowchart LR
    P[Provinsi] -->|provinsi_id| K[Kabupaten atau kota]
    K -->|provinsi_id + kabupaten_id| C[Kecamatan]
    C -->|semua ID induk| D[Desa atau kelurahan]
    D --> R[Detail wilayah dan metadata opsional]
```

Saat pilihan induk berubah, reset pilihan turunannya dan batalkan request lama jika masih berlangsung. Gunakan `id` sebagai value input dan `nama`/`jenis` sebagai label. Jangan menebak kode pos dari nama desa; tampilkan status belum tersedia apabila data belum terverifikasi.

<a name="errors-cache-dan-security"></a>

## 🔒 Kesalahan, cache dan keamanan

| HTTP | Arti / penanganan |
|---:|---|
| 200 | Berhasil; periksa struktur respons atau format lampiran |
| 204 | Preflight CORS diterima, bukan bukti rute tersedia |
| 304 | Representasi tidak berubah, gunakan isi cache; tanpa isi JSON |
| 400 | Input tidak sah/kurang atau induk tidak cocok; perbaiki permintaan |
| 403 | Preflight ditolak |
| 404 | API/rekaman tidak ditemukan (JSON) atau halaman tidak ditemukan (HTML); bukan soft 404 |
| 405 | Metode tidak didukung |
| 413 | Payload terlalu besar |
| 429 | Kuota terlampaui; patuhi Retry-After dan jeda bertahap |
| 500 | Kesalahan internal, tanpa membocorkan stack |
| 503 | Layanan tidak tersedia/kapasitas/integritas/ekstensi; periksa health dan pin |

Error envelope memuat `success: false`, `error.code`, `error.message`, serta field/hint opsional. Health dapat mengembalikan 503 dengan envelope sukses dan status degraded; selalu periksa HTTP status. `INVALID_PARAMETER`, `NOT_FOUND`, `RATE_LIMITED`, dan `SERVICE_UNAVAILABLE` adalah contoh error code. Pertahankan status asli meski JSON parsing gagal.

Respons cacheable dapat memiliki ETag; kirim kembali nilai ETag yang diterima melalui `If-None-Match` untuk URL dan locale yang sama. HTTP 304 tidak memiliki body. `Cache-Control: no-cache` meminta revalidasi data aplikasi; bypass/no-store menghindari caching. Versi dan pin mengisolasi cache, sementara hasil pencarian canonical dapat digunakan lintas locale dengan identitas respons lokal terpisah. ETag bukan tanda tangan kriptografis. Error, health, dan bypass menggunakan no-store.

API publik read-only tidak memerlukan akun/JWT secara default; CORS bukan autentikasi. Rate limiter berbobot menggunakan 100 unit per 60 detik untuk setiap identitas **per instance**. Ingress/WAF perlu melindungi resource secara global. Jangan percaya forwarding header sembarang. CSP membatasi script/resource lokal; tidak menggunakan bypass unsafe-inline. Host aplikasi menolak akses raw `/data/`, secret lokal, dan routing manifest. Production/edge fail-closed tanpa pin yang cocok. Lihat [kebijakan keamanan](SECURITY.md) untuk pelaporan privat, threat model, dan respons operasional.

| Jenis request | Biaya unit |
|---|---:|
| Normal / preflight | 1 |
| Lookup | 3 |
| Scoped search | 5 |
| Wide search | 10 |
| Download | 20 |

<a name="web-explorer"></a>

## 🖥️ Penjelajah web

Frontend dihasilkan dari source: landing page, dokumentasi dengan sidebar/search/breadcrumb/TOC, Playground dan pusat unduhan. Statistik aktif berasal dari metadata. Mendukung ID/EN/AR, RTL, dark/light/system. Region Explorer menggunakan optgroup administratif dan ID stabil; Request Builder dan Search mempunyai state terpisah. Viewer menampilkan raw JSON, error, durasi, ukuran dan cancellation. Pusat unduhan memeriksa versi aktif, trust dan HEAD digest; metadata invalid menonaktifkan link. Ekspor Excel memuat CSV release yang telah diperiksa dan membentuk workbook lokal. Ikon GitHub pada shared header membuka repository resmi di tab baru dengan `noopener noreferrer`. Full native browser acceptance masih membutuhkan evidence.

| Rute lokal | Halaman |
|---|---|
| `/` | Beranda |
| `/docs/` | Ringkasan dokumentasi, mulai cepat, instalasi, konfigurasi, arsitektur |
| `/docs/api/` | Referensi API + 10 halaman API |
| `/playground/` | Penjelajah, pembuat permintaan, pencarian |
| `/docs/examples/`, `/docs/database/` | Integrasi dan skema |
| `/docs/data-quality/`, `/docs/security/`, `/docs/deployment/` | Panduan operasional |
| `/docs/testing/`, `/docs/changelog/`, `/docs/faq/` | Pengujian, riwayat rilis dan FAQ |
| `/downloads/` | Unduhan dataset aktif |
| `/404.html` | 404 sebenarnya dengan noindex dan tautan kembali |

Gunakan server lokal, bukan membuka file HTML langsung. Branding menggunakan [logo](frontend/assets/logo.svg), [favicon](frontend/favicon.svg) dan [asal-usul aset](frontend/ASSETS.md). Canonical origin masih null pada [site.json](frontend/site.json) sampai domain ditinjau.

<a name="download-dan-integritas"></a>

## 📦 Unduhan dan integritas

Unduhan menggunakan release aktif, bukan ukuran atau checksum yang di-hardcode. JSON adalah objek berisi array tiap level, CSV adalah gabungan kolom (array diserialisasi sebagai JSON), dan NDJSON berisi satu record per baris. GET mengirim attachment streaming; HEAD tidak memiliki body dan menyertakan `Repr-Digest`, bukan `Content-Digest`. HTTP 304 juga tanpa body. Digest menggunakan sintaks `sha-256=:base64:`. GET memeriksa SHA-256 lengkap sebelum streaming, lalu memverifikasi blok 256 KiB. HEAD terpin memvalidasi inventory dan keberadaan objek tanpa membaca seluruh payload; HEAD tanpa pin tetap preflight. HEAD bukan bukti byte transfer aktual. Cocokkan versi, ukuran dan SHA-256 GET terhadap katalog yang ditinjau; buang file parsial atau korup meski HTTP 200. Pertahankan kolom ID/kode/kode pos sebagai teks.

| Format | URL / lokasi | Isi |
|---|---|---|
| JSON | `/api/v1/download/json` | Seluruh dataset dalam objek JSON |
| CSV | `/api/v1/download/csv` | Seluruh record, kolom gabungan |
| NDJSON | `/api/v1/download/ndjson` | Satu record JSON per baris |
| XLSX | `/downloads/` | Workbook per cakupan dan level, dibuat di browser |

Verifikasi Bash terhadap **snapshot lokal tervalidasi/terpin** (bukan pengganti persetujuan independen):

```bash
set -e
BASE=http://127.0.0.1:3000/api/v1
curl -fsSI "$BASE/download/csv"
curl --fail-with-body --max-time 120 "$BASE/download/csv" -o wilayah.csv.part
node --input-type=module -e 'import fs from "node:fs";import {createHash} from "node:crypto";const c=JSON.parse(fs.readFileSync("public/data/"+process.env.TENRUSL_DATA_VERSION+"/checksum.json","utf8"));const h=createHash("sha256").update(fs.readFileSync("wilayah.csv.part")).digest("hex");if(h!==c["download/all.csv"])throw Error("Digest mismatch");console.log(h)'
mv wilayah.csv.part wilayah.csv
```

Verifikasi PowerShell terhadap katalog lokal tervalidasi yang sama:

```powershell
$base = 'http://127.0.0.1:3000/api/v1'
curl.exe -fsSI "$base/download/csv"
curl.exe --fail-with-body --max-time 120 "$base/download/csv" -o wilayah.csv.part
if ($LASTEXITCODE -ne 0) { throw 'Incomplete transfer; discard .part' }
$catalog = Get-Content "public/data/$env:TENRUSL_DATA_VERSION/checksum.json" -Raw | ConvertFrom-Json
$actual = (Get-FileHash wilayah.csv.part -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actual -ne $catalog.'download/all.csv') { throw 'Digest mismatch; discard .part' }
Move-Item wilayah.csv.part wilayah.csv
```

Untuk unduhan jarak jauh yang disetujui, bandingkan dengan katalog rilis tervalidasi independen, bukan respons sembarang dari origin tidak tepercaya yang sama. CSV/JSON/NDJSON dan checksum hasil build lokal bukan sumber terlacak. Simpan sampel unduhan di luar checkout gerbang sumber. Aplikasi memverifikasi byte sebelum dan selama transfer. Lihat [Referensi API](docs/API-REFERENCE.md#errors-caching-and-downloads).

<a name="download-excel"></a>

### 📊 Excel XLSX per wilayah

Tidak ada endpoint `/api/v1/download/xlsx`. Fitur Excel menghasilkan file OOXML `.xlsx` asli dari CSV release, bukan mengganti ekstensi CSV. Tidak perlu menginstal Microsoft Excel di server atau menambah library spreadsheet.

**Cara menggunakan:**

1. Jalankan server dengan release terpin yang valid (lihat [Quick start](#instalasi-dan-quick-start)). Buka `http://localhost:3000/downloads/` atau domain HTTPS yang sudah dikonfigurasi.
2. Klik **Muat data Excel**. Browser membaca metadata dan CSV nasional, memeriksa versi, ukuran, SHA-256, schema dan hierarki. Tunggu indikator jumlah record.
3. Pilih provinsi → kabupaten/kota → kecamatan → kelurahan/desa sesuai kebutuhan. Kosongkan pilihan wilayah untuk seluruh Indonesia; pilih hanya provinsi untuk cakupan provinsi beserta turunannya.
4. Pilih semua level atau salah satu: provinsi, kabupaten/kota, kecamatan, kelurahan/desa. Kombinasi tanpa record menonaktifkan tombol unduh.
5. Klik **Unduh Excel (.xlsx)**. Browser memeriksa freshness release sebelum membangun workbook dan memeriksa versi/digest kembali sebelum menyerahkan file. Jika release berubah, muat ulang data. Tombol Batal menghentikan transfer/generasi pada checkpoint.

| Pilihan cakupan | Semua level yang dapat dimuat |
|---|---|
| Seluruh Indonesia | 38 provinsi, 514 kabupaten/kota, 7.285 kecamatan, 83.763 desa/kelurahan pada candidate.5 |
| Provinsi | Record provinsi dan turunannya |
| Kabupaten/kota | Record kabupaten/kota dan turunannya |
| Kecamatan | Record kecamatan dan desa/kelurahan turunannya |
| Kelurahan/desa | Record kelurahan/desa terpilih |

Workbook berisi sheet `Metadata` dan satu sheet untuk setiap level terpilih yang berisi record. Metadata mencatat versi, status verifikasi, SHA-256 CSV, scope dan level; bukan tanda tangan atau sertifikat resmi. Semua nilai disimpan sebagai teks, termasuk kode nol awal dan teks yang menyerupai formula. Worksheet menggunakan AutoFilter dan Freeze Panes. Unicode dipertahankan.

> **Catatan resource:** pemuatan pertama menggunakan CSV nasional sekitar 12,58 MB pada candidate.5, meski hanya ingin satu desa. Batas CSV 32 MiB; fallback ZIP tanpa kompresi lebih besar. Pada mobile dengan memori terbatas, gunakan cakupan kecil setelah pemuatan dan hindari beberapa ekspor bersamaan. Crypto native yang sedang berlangsung tidak selalu dapat dibatalkan seketika. HTTPS/localhost dan Web Crypto diperlukan. Hasil workbook harus digunakan sesuai provenance sumber; coverage resmi tidak berubah karena ekspor. Full browser acceptance tetap diperlukan.

| Masalah | Tindakan |
|---|---|
| Secure context tidak tersedia | Buka HTTPS atau localhost, bukan HTTP origin remote |
| Data stale / release berganti | Refresh metadata, klik muat data kembali |
| 429 / 503 | Tunggu sesuai Retry-After jika tersedia; periksa release dan quota |
| Digest/ukuran tidak cocok | Buang hasil; periksa origin dan versi, jangan melewati verifikasi |
| Kombinasi kosong | Pilih level dalam scope atau perluas cakupan |

📄 Implementasi: [excel.js](frontend/assets/js/excel.js) · [regression tests](tests/unit/excel.test.mjs) · [browser acceptance](tests/browser/frontend.py).

<a name="testing-coverage-dan-performance"></a>

## 🧪 Pengujian, cakupan dan performa

Setelah instalasi toolchain, validasi kandidat, dan ekspor pin lokal untuk extension test:

```bash
npm run lint
npm run typecheck
npm run build
npm run test:api
npm run test:security
npm run test:headers
npm run test:cache
npm run test:data
npm run test:shards
npm run test:i18n
npm run test:excel
npm run test
npm run test:release
npm run test:coverage
npm run test:secrets
node --test scripts/publish-release-safe.selftest.mjs
```

Ambang coverage native (agregat core) dari [vitest.config.ts](vitest.config.ts): lines 90%, branches 90%, statements 70%, functions 55%. Angka ini merupakan **persyaratan minimum**, bukan persentase hasil pengujian. Suite standar memisahkan tiga release-only test; jalankan `test:release` untuk memverifikasi dataset kandidat. Pengujian kompatibilitas Node 22 pada fase sebelumnya bukan hasil native Node 24/Vitest. Gunakan laporan terbaru pada commit aktual; jangan mengutip angka coverage historis sebagai status saat ini. Tidak ada klaim coverage lulus tanpa laporan aktual. Browser diuji melalui suite terpisah:

```bash
python -m pip install playwright==1.57.0
python -m playwright install chromium firefox webkit
npm run test:browser
```

8.064 kombinasi layout dikonfigurasi: 28 route × 3 locale × 4 pasangan tema/skema × 8 viewport × 3 engine; 84 screenshot sampel. Tambahan 25 kombinasi scope/level Excel per engine memvalidasi workbook dan kombinasi kosong. Angka ini adalah matrix konfigurasi, bukan jumlah test yang sudah lulus. Browser atau engine yang belum terpasang menghasilkan BLOCKED/FAIL, bukan PASS. Lihat [Pengembangan](docs/DEVELOPMENT.md#browser-and-accessibility). Pada Windows, jika interpreter Python berbeda dengan pip:

Jika `py` tidak dikenali, periksa `python --version`. Jika Python 3.12 belum tersedia, instal dari [python.org](https://www.python.org/downloads/windows/) atau gunakan `winget install --id Python.Python.3.12 --exact`, lalu buka terminal baru. Gunakan virtual environment di luar source project agar tidak ikut paket source.

```powershell
python --version
python -m venv "$env:LOCALAPPDATA\TenRusl\browser-venv"
$env:TENRUSL_BROWSER_PYTHON = "$env:LOCALAPPDATA\TenRusl\browser-venv\Scripts\python.exe"
& $env:TENRUSL_BROWSER_PYTHON -m pip install playwright==1.57.0
& $env:TENRUSL_BROWSER_PYTHON -m playwright install chromium firefox webkit
npm run test:browser
```

Jalankan fault-injection lokal tanpa mengakses provider. Benchmark tanpa `--origin` menjalankan server loopback sementara dengan snapshot kandidat lokal yang sudah disiapkan; tidak perlu menjalankan `npm run dev`. Untuk target eksplisit, gunakan hanya server yang Anda kelola dengan versi/pin dan batas request yang sesuai:

```bash
npm run test:load -- --self-test
npm run test:load
```

```bash
npm run test:load -- --origin http://127.0.0.1:3000 --version "$TENRUSL_DATA_VERSION" --requests 8 --concurrency 2 --downloads --report .staging/load.json
```

Batas benchmark tetap 100 ms untuk list/detail, 500 ms untuk search, 2.000 ms untuk HEAD dan 120.000 ms untuk download (default). Kegagalan latensi tetap menghasilkan FAIL; pengukuran tahap lain diteruskan jika kontrak HTTP masih valid. Kegagalan HTTP/transport/integritas menghentikan tahap berikutnya. Laporkan latensi p50/p95/p99, throughput, error, concurrency dan digest transfer. RSS client bukan puncak memori server. Kumpulkan metrik server terpisah. Uji beban jarak jauh membutuhkan izin eksplisit dan versi/pin yang benar. Jangan uji beban pihak ketiga. Jalankan pengukuran baru pada artifact dan runtime yang akan digunakan. Hasil benchmark lokal bukan SLA production.

<a name="cicd-dan-quality-gates"></a>

## 🔁 CI/CD dan gerbang mutu

```bash
npm run check:secrets
npm run check:dependencies
npm run check:filesize -- --version "$TENRUSL_DATA_VERSION"
npm run package:source
npm run check:deployment -- --live-origin http://127.0.0.1:3000
npm run quality-gate -- --ci-candidate --native-docker --native-runtimes
```

[GitHub Actions](.github/workflows/ci.yml) berjalan pada push ke main, pull request dan workflow dispatch. Candidate job memakai clean checkout, strict npm ci, private candidate, build, mandatory Excel regression, load fault regression, native Vitest/V8/browser/Node/Bun/Deno/Docker, source archive dan evidence upload. Pin kandidat hanya untuk CI. Laporan mesin `.staging/ci-evidence/gate-results.json` memisahkan regresi native dan hasil ambang V8, mengidentifikasi checksum kandidat dan mencatat mode penuh atau kandidat. Job staging manual terlindungi memverifikasi lingkungan Cloudflare yang sudah dikonfigurasi; workflow tidak menerapkan atau menyetujui produksi. Mode kandidat hanya mengecualikan penghalang khusus rilis yang tercantum; kegagalan dan blokir wajib tetap gagal. `npm run quality-gate` penuh memerlukan bukti resmi, native, hosted dan produksi. Exit 0 PASS, 1 FAIL, 2 BLOCKED. Jangan lewati test atau turunkan ambang. Secret scanner bersifat heuristik, bukan pemeriksaan riwayat. Jalankan audit dependency terkini saat terhubung, tinjau temuan. Output staging penyedia usang mungkin perlu regenerasi sebelum validasi deployment.

### 🔄 Alur CI/CD

```mermaid
flowchart TD
    A[Push atau pull request] --> B[Clean checkout dan exact toolchain]
    B --> C[Strict npm ci]
    C --> D[Build frontend dan kandidat dataset]
    D --> E[Typecheck lint dan native test]
    E --> F[Coverage browser dan runtime verification]
    F --> G{Gate kandidat lulus?}
    G -->|Tidak| H[Review log dan perbaiki source]
    G -->|Ya| I[Upload evidence commit version checksum]
    I --> J[Review resmi dan staging terpisah]
    J --> K{Persetujuan independen?}
    K -->|Belum| L[Production tetap tertahan]
    K -->|Ya| M[Promosi oleh operator berwenang]
```

CI kandidat tidak melakukan promosi production otomatis. Report schema 2 mengikat commit, run ID/attempt, versi, pin, toolchain, clean source, hasil gate dan SHA-256 artefak. `official_approval=not_attested` dan `production_decision=NO_GO` bukan status publikasi. Cek workflow melalui tab Actions di GitHub, unduh artifact `tenrusl-candidate-evidence`, dan tinjau `gate-results.json` terhadap commit yang akan dirilis.

### ⌨️ Ringkasan perintah npm

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server Node mode development, watch source |
| `npm run build` / `npm start` | Build Node/Worker dan jalankan Node compiled |
| `npm run frontend:build` / `npm run frontend:check` | Generate portal dan verifikasi deterministik |
| `npm run data:prepare-candidate` | Siapkan kandidat lokal immutable |
| `npm run validate:canonical` | Validasi ID, kode, provenance dan relasi |
| `npm run data:validate-shards` | Validasi distribusi, inventory, checksum |
| `npm run data:report` | Laporan data dan field coverage |
| `npm run typecheck` / `npm run lint` | Type safety dan pemeriksaan statis |
| `npm run test` / `npm run test:watch` | Suite regression dan watch |
| `npm run test:release` | Pengujian HTTP, shard dan pencarian nasional khusus rilis |
| `npm run test:coverage` | V8 coverage dan threshold core |
| `npm run test:browser` | Browser matrix native dan validasi workbook |
| `npm run test:excel` | Regression XLSX, scope, integritas dan cancellation (TAP eksplisit) |
| `npm run format` | Format source JS/TS dengan TypeScript yang sudah terpin; bukan data atau Markdown |
| `npm run format:check` | Periksa format tanpa menulis file |
| `npm run test:load -- --self-test` | Fault-injection loopback |
| `npm run test:load` | Benchmark kandidat lokal dengan server loopback sementara; `--origin` untuk target eksplisit |
| `npm run verify:native -- --node --docker --bun --deno` | Native smoke runtime terpilih (tool terkait harus tersedia) |
| `npm run test:secrets` / `npm run check:secrets` | Regression scanner dan secret scan |
| `npm run check:dependencies` / `npm run check:filesize` | Audit dependency dan budget ukuran |
| `npm run package:source` | ZIP source sesuai allowlist |
| `npm run check:deployment` | Validasi artifact, konfigurasi dan smoke jika origin disediakan |
| `npm run quality-gate` | Acceptance gate menyeluruh |

<a name="deployment"></a>

## ☁️ Penerapan (deployment)

**Deployment production memerlukan persetujuan independen.** Ikuti [panduan deployment](docs/DEPLOYMENT.md) untuk workflow lengkap dan versi/pin/origin yang disediakan operator. Pisahkan packaging, dry-run, staging, dan production. Konfigurasi provider yang tersedia di repository bukan bukti deployment live. Gunakan variabel aktual yang telah ditinjau; checksum kandidat lokal tidak boleh dianggap approval.

### ⚙️ Prasyarat deployment

Siapkan artifact release dan checksum yang telah ditinjau, target staging, serta akun/izin provider. Atur variabel berikut melalui environment build dan runtime masing-masing provider:

| Variabel | Nilai |
|---|---|
| `NODE_ENV` | `production` untuk Node production |
| `TENRUSL_DATA_VERSION` | Versi yang akan diterapkan |
| `TENRUSL_RELEASE_CHECKSUM_SHA256` | Digest 64-heksadesimal yang ditinjau independen |
| `TENRUSL_ASSET_ORIGIN` | Origin distribusi HTTPS immutable untuk edge/remote adapter |
| `TENRUSL_RATE_LIMIT_ENABLED` | `true` untuk production/edge |

Jangan gunakan placeholder origin pada deployment nyata. Credential provider disimpan melalui pengaturan secret provider, bukan di source repository.

### ☁️ Cloudflare First

```bash
npm run frontend:build
node scripts/build-deployment.mjs origin
# Setelah distribusi disetujui dan tersedia di TENRUSL_ASSET_ORIGIN:
node scripts/build-deployment.mjs worker
node scripts/build-deployment.mjs pages
npm run typecheck:cloudflare
npm run deploy:cloudflare:dry-run -- --env staging --var "TENRUSL_DATA_VERSION:$TENRUSL_DATA_VERSION" --var "TENRUSL_RELEASE_CHECKSUM_SHA256:$TENRUSL_RELEASE_CHECKSUM_SHA256" --var "TENRUSL_ASSET_ORIGIN:$TENRUSL_ASSET_ORIGIN"
```

Output origin `.staging/distribution-origin/` berisi path versi immutable dan file besar. Worker `.staging/worker-public` menggunakan ASSETS dan shared engine; Pages `.staging/pages-public` berisi bundle `_worker.js`. Provider harus memperoleh binding versi, pin dan origin eksplisit; environment shell tidak otomatis menjadi binding runtime. Origin data terpisah harus HTTPS, tanpa redirect, dengan byte yang tepat dan quota protection. Jangan mengekspos raw canonical source. Lihat [static CDN](adapters/static-cdn/README.md) dan [wrangler.jsonc](wrangler.jsonc).

Setelah artifact dan pin disetujui untuk **staging**, operator berwenang dapat menjalankan deploy Worker berikut dari shell Bash yang sudah memuat tiga variabel reviewed di atas (Wrangler harus terautentikasi):

```bash
npm run deploy:cloudflare -- --env staging \
  --var "TENRUSL_DATA_VERSION:$TENRUSL_DATA_VERSION" \
  --var "TENRUSL_RELEASE_CHECKSUM_SHA256:$TENRUSL_RELEASE_CHECKSUM_SHA256" \
  --var "TENRUSL_ASSET_ORIGIN:$TENRUSL_ASSET_ORIGIN"
```

Untuk Cloudflare Pages, gunakan artifact `.staging/pages-public` pada project Pages yang telah dikonfigurasi, beserta binding/env yang cocok. Tidak ada deploy otomatis dari CI ini. Lihat [panduan Worker dan Pages](docs/DEPLOYMENT.md#cloudflare-workers-and-pages) untuk detail. Endpoint production hanya boleh dipromosikan setelah acceptance selesai.

### 🐳 Node / Docker / Bun / Deno

Node melayani compiled output dengan snapshot lokal yang sesuai. Docker membangun dari source dan memverifikasi pin release, yang diberikan sebagai build argument sekaligus runtime variable. Gunakan Compose agar konfigurasi port, healthcheck, non-root dan read-only filesystem tetap konsisten. Profil Nginx opsional dapat diaktifkan dengan `docker compose --profile proxy up -d`; TLS dikonfigurasi pada trusted ingress. Script `docker:build`/`docker:run` langsung tidak otomatis memasok pin yang diperlukan, sehingga Compose lebih sesuai. Deno remote deployment sengaja belum dikonfigurasi; gunakan runtime lokal dengan permission yang terbatas.

Contoh alur self-hosting (variabel versi dan pin harus sesuai artifact yang telah ditinjau):

```bash
npm run build
npm start
```

```bash
# Docker Compose menggunakan version/pin pada build dan runtime.
docker compose config
docker compose build
docker compose up -d
docker compose ps
docker compose logs --tail=100
# Hentikan saat selesai.
docker compose down
```

```bash
# Pilih salah satu runtime alternatif, jangan jalankan semuanya pada port yang sama.
npm run start:bun
# atau
npm run start:deno
```

### 🌐 Serverless dan hosting lainnya

| Platform | Konfigurasi / panduan |
|---|---|
| Vercel | [vercel.json](vercel.json), `node scripts/build-deployment.mjs vercel`, `.vercel/output` |
| Netlify | [netlify.toml](netlify.toml), `node scripts/build-deployment.mjs netlify`, `.staging/netlify-public` |
| VPS/Nginx | [Panduan](adapters/vps-nginx/README.md), [contoh Nginx](config/nginx.conf.example) |
| Fly.io | [Panduan](adapters/flyio/README.md), [fly.toml](fly.toml) |
| Koyeb | [Panduan](adapters/koyeb/README.md), root Dockerfile |
| Railway | [Panduan](adapters/railway/README.md), [railway.json](railway.json), Dockerfile |
| Render | [Panduan](adapters/render/README.md), [render.yaml](render.yaml), Dockerfile |

Untuk preview/staging Vercel dan Netlify, siapkan origin HTTPS dan variabel reviewed yang sama sebelum packaging:

```bash
npm run frontend:build
node scripts/build-deployment.mjs vercel
node scripts/build-deployment.mjs netlify
```

Gunakan artifact yang dihasilkan pada project provider staging yang telah dikonfigurasi; ikuti panduan [Penerapan](docs/DEPLOYMENT.md#other-runtimes-and-providers). Script `deploy:vercel` dan `deploy:netlify` memanggil `--prod`, sehingga jangan digunakan untuk preview. `deploy:deno` sengaja gagal karena remote Deno belum dikonfigurasi. Tidak ada klaim bahwa seluruh provider sudah live.

Vercel dan Netlify memerlukan versi, pin dan remote asset origin yang cocok pada build/runtime. `TENRUSL_DEPLOY_BUILD_RELEASE=1` mengizinkan private rebuild, bukan publication. Provider Docker harus memasok version/pin sebagai build arguments dan runtime variables; apabila tidak didukung, gunakan image terverifikasi yang dibangun terpisah jika tersedia. Tinjau kapasitas dan staging. Hindari bypass origin, rewriting HTML provider, serta forwarding yang tidak dipercaya.

<a name="staging-approval-dan-rollback"></a>

## 🛡️ Persetujuan staging dan pemulihan

1. Siapkan kandidat baru, validasi kesetaraan kanonis, inventaris dan digest. Tinjau asal-usul data dan kekurangan yang belum selesai.
2. Tinjau checksum, aplikasi/versi, artefak, sumber, kompatibilitas, bukti native dan keamanan secara independen. Pin lokal yang dibuat sendiri bukan persetujuan.
3. Publikasikan distribusi yang ditinjau ke origin immutable terpisah, kemas aplikasi yang cocok, dan atur binding staging eksplisit. Verifikasi byte origin dan perilaku aplikasi secara terpisah.
4. Jalankan pengujian native Node/Docker/Bun/Deno, browser, cakupan, Cloudflare dry run dan CI terhost. Atur variabel staging terlindungi `TENRUSL_STAGING_DATA_VERSION`, `TENRUSL_STAGING_CHECKSUM_SHA256`, `TENRUSL_ASSET_ORIGIN`, `TENRUSL_EDGE_ORIGIN`. Gunakan workflow dispatch hanya setelah staging siap.
5. Jalankan `npm run check:deployment -- --live-origin "$TENRUSL_EDGE_ORIGIN"` dan uji beban staging berizin, catat latensi/error/CPU/RSS aktual, digest dan bukti rollback. Semua gerbang wajib harus lulus. Setujui produksi secara manual.
6. Simpan artefak/image aplikasi yang telah disetujui beserta versi, checksum dan origin. Rollback menggantinya bersama-sama, memulai ulang cache yang tidak kompatibel, memeriksa health/meta/wilayah/search/404/CSP/unduhan serta metrik trafik. Jangan mengubah snapshot immutable secara langsung.

Verifikasi provider, promosi production, dan rollback harus dibuktikan pada environment target. Lihat [Keamanan](SECURITY.md), [Pengembangan](docs/DEVELOPMENT.md), [Penerapan](docs/DEPLOYMENT.md).

<a name="troubleshooting"></a>

## 🔧 Pemecahan masalah

| Gejala | Solusi |
|---|---|
| Kegagalan npm ci/engine | Periksa Node 24/npm 11–12, lockfile dan kebijakan instalasi; tanpa bypass |
| Inventaris hasil build hilang | `npm run frontend:build`, lalu build ulang dan typecheck |
| Berkas asing / symlink | Tinjau path tak terduga, pindahkan dari sumber, jangan longgarkan daftar izin |
| Snapshot tidak cocok atau sudah ada | Validasi versi yang tepat; simpan artefak lama; gunakan versi baru jika byte berubah |
| Pin produksi belum tersedia | Sediakan versi dan checksum yang ditinjau independen; jangan nonaktifkan gerbang |
| Lookup/data-quality 503 | Periksa versi aktif, pin dan extension artifact; tanpa pin lokal dapat unavailable |
| Excel tidak dapat dimuat | Pastikan release terpin valid, HTTPS/localhost, metadata/digest cocok, dan quota cukup |
| XLSX tidak tersedia di API | Gunakan `/downloads/`, bukan `/api/v1/download/xlsx` |
| HTTP 400 | Perbaiki format ID, induk wajib, parameter kueri dan alias |
| Nama kota/kabupaten sama | Gunakan `jenis`, induk dan string `id`; jangan hapus duplikasi berdasarkan nama |
| HTTP 429/503 during load | Patuhi jeda bertahap, batasi pencarian, periksa kuota dan kapasitas; tanpa bypass produksi |
| 304/HEAD JSON parse error | Respons ini tanpa isi; gunakan representasi cache atau header |
| Digest tidak cocok/berkas parsial | Buang berkas, investigasi origin/versi/pin; jangan ubah hash yang diharapkan agar cocok |
| Browser tidak tersedia | Install Python Playwright pada interpreter yang sama dan ketiga engine browser |
| `TS2769` pada konfigurasi Vitest | Pastikan patch typing `vitest.config.ts` telah diterapkan; jalankan typecheck ulang |
| `test:coverage` gagal | Periksa `coverage/index.html` dan `coverage/coverage-final.json`; tambah regression test, jangan turunkan threshold |
| `tracked-file-missing` | Tinjau `git ls-files --deleted`; restore file penting atau stage penghapusan yang disengaja |
| `public/data` ENOENT | `npm run data:prepare-candidate`, lalu validasi versi `.5`; pulihkan versi historis bila diperlukan |
| Deployment/CSP kedaluwarsa | Bangun ulang frontend dan artefak platform dari sumber dan rilis yang sama |
| Arsip sumber memuat dokumen lama atau rahasia | Arsipkan laporan historis, keluarkan hasil build dari indeks Git, pisahkan rahasia lokal dari checkout pengujian |

<a name="kontribusi"></a>

## 🤝 Kontribusi

[Repository GitHub](https://github.com/kakrusliandika/TenRusl-API-Wilayah-Indonesia) · [Issues](https://github.com/kakrusliandika/TenRusl-API-Wilayah-Indonesia/issues) · [Pull requests](https://github.com/kakrusliandika/TenRusl-API-Wilayah-Indonesia/pulls)

Kontribusi bug fix, dokumentasi, pengujian, dan perbaikan data disambut. Ikuti alur berikut:

1. Fork atau clone repository, buat branch yang fokus pada satu perubahan.
2. Untuk bug, sertakan langkah reproduksi, hasil aktual, dan hasil yang diharapkan. Untuk data, sertakan sumber, periode efektif, kode wilayah dan bukti pencocokan.
3. Pertahankan kontrak read-only, ID canonical, hierarchy, dan kompatibilitas API. Tambahkan regression test untuk perubahan perilaku.
4. Jalankan lint, typecheck, test serta gate yang relevan; perbarui dokumentasi dan bagian Unreleased di [CHANGELOG](CHANGELOG.md).
5. Buka pull request dengan ringkasan perubahan, evidence sebelum/sesudah, dampak kompatibilitas dan rollback.

Jangan commit artifact generated, credential, data pribadi, atau bukti sumber privat. Untuk kerentanan keamanan gunakan proses pelaporan privat pada [SECURITY.md](SECURITY.md), bukan issue publik.

<a name="dokumentasi"></a>

## 📚 Dokumentasi

| Panduan | File |
|---|---|
| Arsitektur | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| Database | [docs/DATABASE.md](docs/DATABASE.md) |
| Kualitas data | [docs/DATA-QUALITY.md](docs/DATA-QUALITY.md) |
| Referensi API | [docs/API-REFERENCE.md](docs/API-REFERENCE.md) |
| OpenAPI | [docs/openapi.yaml](docs/openapi.yaml) |
| Persiapan | [docs/SETUP.md](docs/SETUP.md) |
| Pengembangan | [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) |
| Penerapan | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| Asal-usul aset | [frontend/ASSETS.md](frontend/ASSETS.md) |
| Keamanan | [SECURITY.md](SECURITY.md) |
| Riwayat rilis | [CHANGELOG.md](CHANGELOG.md) |

Panduan Markdown merupakan dokumentasi teknis, sedangkan JSON halaman frontend adalah presentasi lokal dalam tiga bahasa. Sinkronkan keduanya dengan script dan kontrak OpenAPI.

<a name="sumber-data-dan-lisensi"></a>

## 📜 Sumber data dan lisensi

Asal-usul data dicatat di `data/registry/sources.json`, identitas di `ids.json`, dan perubahan di `migrations.json`. Periksa sumber yang telah ditinjau dan tanggal efektifnya; penerimaan referensi resmi masih belum selesai. Rujukan rekonsiliasi meliputi [Kemendagri JDIH](https://jdih.kemendagri.go.id/), [JDIH BPK](https://peraturan.bpk.go.id/), [BPS](https://www.bps.go.id/), [Satu Data](https://data.go.id/) dan [Pos Indonesia](https://kodepos.posindonesia.co.id/). Tautan ini merupakan titik awal rujukan, bukan bukti autentikasi setiap rekaman. Pertahankan atribusi dan verifikasi izin/lisensi tiap sumber sebelum publikasi ulang. Perangkat lunak berlisensi MIT sesuai [LICENSE](LICENSE); catatan atribusi data merujuk CC BY 4.0. Catatan tersebut tidak secara independen memastikan hak atau akurasi seluruh rekaman yang diimpor. Komponen pihak ketiga tetap mengikuti lisensinya; [catatan aset](frontend/ASSETS.md) mendokumentasikan bendera dan logo. Tidak ada jaminan kelengkapan resmi atau uptime.

<a name="roadmap"></a>

## 🗺️ Peta jalan

| Area | Status / sasaran |
|---|---|
| REST API hierarki, pencarian, download, cache | Implementasi tersedia |
| Web Explorer, dokumentasi, ID/EN/AR | 28 route tersedia; full browser acceptance perlu bukti |
| Node.js dan Vitest | Native regression dan coverage pada commit terbaru tetap wajib |
| Excel browser | Implementasi tersedia; native Chromium/Firefox/WebKit acceptance masih diperlukan |
| SEO | Generator tersedia; isi canonical origin hanya setelah domain production ditinjau |
| V8 coverage | Threshold core tetap 90% lines/branches; hasil native patch terbaru perlu dikonfirmasi |
| Kode BPS, luas wilayah, RW/RT | Pengayaan dan rekonsiliasi berbasis sumber resmi berlanjut |
| Runtime dan provider | Verifikasi native Docker/Bun/Deno/edge serta preview per provider |
| Hosted CI/CD | Evidence exact commit, version dan digest |
| Production | Persetujuan independen setelah seluruh gate wajib terpenuhi |

---

<p align="center">
  <img src="frontend/assets/logo.svg" width="40" height="40" alt="TenRusl">
</p>
<p align="center"><strong>TenRusl · API Wilayah Indonesia</strong></p>
<p align="center">Dibangun untuk integrasi data wilayah yang terstruktur, transparan, dan dapat diverifikasi.</p>
<p align="center"><a href="#top">Kembali ke atas ↑</a> · <a href="LICENSE">Lisensi MIT</a> · <a href="SECURITY.md">Security</a></p>
