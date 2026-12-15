<a name="top"></a>

<p align="center">
  <img src="frontend/assets/logo.svg" width="112" height="112" alt="Logo TenRusl API Wilayah Indonesia">
</p>

<h1 align="center">TenRusl API Wilayah Indonesia</h1>

<p align="center"><strong>Seluruh Indonesia. Dalam satu API.</strong></p>
<p align="center">REST API wilayah administratif Indonesia · JSON Native · Cloudflare First</p>

<p align="center">
  <a href="package.json"><img alt="Version 1.0.1" src="https://img.shields.io/badge/version-1.0.1-2563eb?style=flat-square"></a>
  <a href="docs/API-REFERENCE.md"><img alt="REST API v1" src="https://img.shields.io/badge/REST_API-v1-0891b2?style=flat-square"></a>
  <a href="docs/DATABASE.md"><img alt="JSON schema 2" src="https://img.shields.io/badge/JSON_schema-2-334155?style=flat-square&amp;logo=json&amp;logoColor=white"></a>
  <a href="package.json"><img alt="TypeScript 5.9.3" src="https://img.shields.io/badge/TypeScript-5.9.3-3178C6?style=flat-square&amp;logo=typescript&amp;logoColor=white"></a>
  <a href="package.json"><img alt="Node.js 24.x" src="https://img.shields.io/badge/Node.js-24.x-339933?style=flat-square&amp;logo=nodedotjs&amp;logoColor=white"></a>
  <a href="LICENSE"><img alt="MIT software license" src="https://img.shields.io/badge/License-MIT-64748b?style=flat-square"></a>
</p>
<p align="center">
  <a href="wrangler.jsonc"><img alt="Cloudflare Workers and Pages adapters" src="https://img.shields.io/badge/Cloudflare-Workers%20%26%20Pages-F38020?style=flat-square&amp;logo=cloudflare&amp;logoColor=white"></a>
  <a href="Dockerfile"><img alt="Docker support" src="https://img.shields.io/badge/Docker-Container-2496ED?style=flat-square&amp;logo=docker&amp;logoColor=white"></a>
  <a href="vitest.config.ts"><img alt="Vitest and V8 tooling" src="https://img.shields.io/badge/Testing-Vitest%20%2B%20V8-6E9F18?style=flat-square&amp;logo=vitest&amp;logoColor=white"></a>
  <a href=".github/workflows/ci.yml"><img alt="Candidate CI workflow" src="https://img.shields.io/badge/GitHub_Actions-Candidate-2088FF?style=flat-square&amp;logo=githubactions&amp;logoColor=white"></a>
  <a href="docs/DATA-QUALITY.md"><img alt="Release candidate, not production approved" src="https://img.shields.io/badge/Release-Candidate-d97706?style=flat-square"></a>
</p>

<p align="center">
  <a href="#instalasi-dan-quick-start">🚀 Mulai</a> &nbsp;·&nbsp;
  <a href="#api-reference">📖 API</a> &nbsp;·&nbsp;
  <a href="#deployment">☁️ Deployment</a> &nbsp;·&nbsp;
  <a href="#kontribusi">🤝 Kontribusi</a>
</p>

---

TenRusl adalah REST API **read-only** untuk mengintegrasikan data provinsi, kabupaten/kota, kecamatan, dan desa/kelurahan Indonesia ke dalam aplikasi web, mobile, backend, maupun sistem informasi. Data disimpan sebagai JSON berversi; tidak diperlukan database server atau ORM. Portal dokumentasi dan Playground disertakan untuk menjelajahi API secara interaktif.

> **Status rilis:** kandidat pengembangan `v1.0.1-canonical.5`. Implementasi tersedia, tetapi rekonsiliasi data resmi dan persetujuan produksi independen belum selesai. Badge di atas menunjukkan teknologi dan konfigurasi repository, bukan klaim hasil CI, coverage atau uptime. Domain publik belum ditetapkan.

<a name="daftar-isi"></a>

## 📑 Daftar isi

- [🧭 Overview](#overview)
- [✨ Fitur utama](#fitur-utama)
- [🛠️ Technology stack](#technology-stack)
- [🗂️ Dataset dan kualitas data](#dataset-dan-kualitas-data)
- [🏗️ Arsitektur](#arsitektur)
- [📁 Struktur dan kebijakan repository](#struktur-dan-kebijakan-repository)
- [🚀 Instalasi dan quick start](#instalasi-dan-quick-start)
- [⚙️ Environment](#environment)
- [🔄 Workflow development dan build data](#workflow-development-dan-build-data)
- [📡 API reference](#api-reference)
- [💻 Contoh integrasi](#contoh-integrasi)
- [🔒 Errors cache dan security](#errors-cache-dan-security)
- [🖥️ Web Explorer](#web-explorer)
- [📦 Download dan integritas](#download-dan-integritas)
- [🧪 Testing coverage dan performance](#testing-coverage-dan-performance)
- [🔁 CI/CD dan quality gates](#cicd-dan-quality-gates)
- [☁️ Deployment](#deployment)
- [🛡️ Staging approval dan rollback](#staging-approval-dan-rollback)
- [🔧 Troubleshooting](#troubleshooting)
- [🤝 Kontribusi](#kontribusi)
- [📚 Dokumentasi](#dokumentasi)
- [📜 Sumber data dan lisensi](#sumber-data-dan-lisensi)
- [🗺️ Roadmap](#roadmap)

<a name="overview"></a>

## 🧭 Overview

TenRusl menyediakan hierarki wilayah administratif Indonesia sebagai data JSON versioned dan REST API read-only. Dataset canonical dapat diaudit langsung tanpa SQL, ORM atau database server. Aplikasi mengonsumsi snapshot immutable dengan verifikasi schema, inventory, checksum dan relasi. Shared core digunakan oleh runtime adapters untuk menjaga kontrak API konsisten. Web Explorer merupakan portal dokumentasi dan eksplorasi API yang dihasilkan dari source HTML/JSON/CSS/JS lokal; bukan dashboard CRUD.

| Identitas | Nilai |
|---|---|
| Application | `1.0.1` |
| API prefix | `/api/v1` |
| Canonical schema | `2` |
| Dataset development candidate | `v1.0.1-canonical.5` |
| Production dataset | Versi eksplisit yang disetujui secara independen, belum ditetapkan |
| Source license | MIT (lihat [LICENSE](LICENSE)) |
| Public domain | Belum dikonfirmasi; canonical origin tetap null |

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
| ⚡ Performa | Cache berbatas, search shards, concurrency dan streaming |
| 🔒 Keamanan | Trusted ingress, weighted rate limit, CSP, CORS, immutable checksum pin |
| 🖥️ Frontend | 28 route, ID/EN/AR, RTL, light/dark/system, docs navigation, Playground dan Unduhan |
| ☁️ Runtime | Node, Cloudflare Workers/Pages, Bun, Deno, Vercel, Netlify; Docker untuk self-hosted/providers |
| 🧪 Kualitas | Validasi canonical, unit/integration test, browser matrix, load runner, CI evidence |

Keberadaan implementasi tidak membuktikan seluruh runtime dan browser telah lulus acceptance. Endpoint extension memerlukan pin dan artifact yang sesuai; `503` adalah status unavailable, bukan data kosong.

<a name="technology-stack"></a>

## 🛠️ Technology stack

| Lapisan | Teknologi |
|---|---|
| Language | TypeScript (ES2022/NodeNext), JavaScript modules |
| Data | JSON Native, registry, parent-index, search shards |
| Backend | Shared Fetch-compatible API core, runtime-specific transport/storage |
| Frontend | Static generator, semantic HTML, CSS logical properties, vanilla JavaScript, local SVG |
| Specifications | OpenAPI 3.1 source (`docs/openapi.yaml`) |
| Edge | Wrangler, Worker/Pages ASSETS bindings, separate HTTPS distribution origin |
| Native | Node.js 24.x; Bun and Deno adapters; Docker + optional Nginx |
| Testing | Vitest, V8 coverage, Python Playwright (Chromium/Firefox/WebKit), native HTTP benchmark |
| Toolchain | npm 11–12, exact package-lock, CI Node 24.22.3/npm 12.0.1 |

Tidak ada kebutuhan menambah database SQL atau framework UI besar untuk data read-only ini. Perubahan dependency memerlukan review lockfile dan install-script policy.

<a name="dataset-dan-kualitas-data"></a>

## 🗂️ Dataset dan kualitas data

Inventaris canonical berdasarkan source kumulatif dan patch pengayaan hingga RW Batch 04 (dihitung ulang dari JSON pada 15 Desember 2026):

| Level | Record | ID |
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

### Kelengkapan field opsional

| Field | Terisi | Total | Kelengkapan | Belum terisi |
|---|---:|---:|---:|---:|
| Kode BPS kecamatan | 1.211 | 7.285 | 16,62% | 6.074 |
| Kode BPS desa/kelurahan | 522 | 83.763 | 0,62% | 83.241 |
| Luas wilayah kecamatan | 1.755 | 7.285 | 24,09% | 5.530 |
| Luas wilayah desa/kelurahan | 906 | 83.763 | 1,08% | 82.857 |
| Kode pos desa/kelurahan | 83.763 | 83.763 | 100% | 0 |
| Desa/kelurahan dengan RW | 429 | 83.763 | 0,51% | 83.334 |
| Logo wilayah | 0 | 91.600 | 0% | 91.600 |

Total objek RW: **2.895**; sebagian daftar RW masih parsial. Kode pos terisi secara struktural, tetapi belum memiliki verified attestation dalam laporan sebelumnya. Karena itu, endpoint pencarian kode pos yang mensyaratkan attestation dapat mengembalikan nol kecocokan. Baseline eksternal jumlah desa masih berbeda satu. `null` berarti data belum diketahui/tersedia; `[]` bukan otomatis bukti bahwa suatu wilayah tidak memiliki data. Luas menggunakan meter persegi (m²), bukan km². Jumlah di atas merupakan inventaris repository, bukan statistik nasional resmi terkini.

Gunakan `npm run data:report` untuk memperoleh laporan aktual dari checkout Anda. Baca [Data Quality](docs/DATA-QUALITY.md) untuk metode rekonsiliasi, provenance dan status per-field.

ID dan nama canonical tidak diubah untuk tampilan. Contoh `62131001` Kabupaten Bogor dan `62131019` Kota Bogor memiliki nama `Bogor` yang sama, tetapi kind dan ID berbeda. `level=kabupaten` mencakup keduanya. Jangan join berdasarkan nama saja, cast ID ke number, atau derive kode resmi dari ID.

<a name="arsitektur"></a>

## 🏗️ Arsitektur

```mermaid
flowchart TD
    E[Reviewed official evidence] --> R[Compare and dry-run enrichment]
    R --> D[Canonical JSON and registry]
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
    API --> U[External consumers]
```

Source canonical adalah satu sumber data yang dipelihara; runtime tidak menulis record. Registry memuat stable identity, migration dan provenance. Snapshot berisi parent lists, search catalog/shards, metadata, manifest, checksum dan distribution/lookup artifacts. Reader memvalidasi payload terhadap katalog; production/edge memerlukan pin independen untuk katalog itu sendiri. Download preflight memverifikasi file lengkap lalu blok transfer untuk mendeteksi mutasi. Health hanya sampled readiness. Cache per instance; ingress/global limits harus disediakan operator. Lihat [Architecture](docs/ARCHITECTURE.md) dan [Database](docs/DATABASE.md).

<a name="struktur-dan-kebijakan-repository"></a>

## 📁 Struktur dan kebijakan repository

```text
TenRusl-API-Wilayah-Indonesia/
├── .github/workflows/ci.yml
├── adapters/                  # runtime adapters and platform guides
├── config/                    # nginx example
├── data/                      # canonical source (tracked)
│   ├── provinsi.json
│   ├── kabupaten/
│   ├── kecamatan/
│   ├── kelurahan/
│   └── registry/              # ids, migrations, sources
├── docs/                      # technical Markdown and OpenAPI source
├── frontend/                  # website source (tracked)
│   ├── assets/                # logo, icons, flags, CSS, JS
│   ├── pages/                 # 28 page JSON sources
│   ├── favicon.svg
│   ├── shell.html
│   └── site.json
├── scripts/                   # validation, build, packaging, gates
├── src/core/                  # shared API engine
├── tests/                     # unit, integration, browser, performance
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

File generated lokal (tidak di-track): `public/`, `dist/`, `src/core/frontend-inventory.ts`, `.staging/`, coverage, provider caches and `node_modules/`. `.env` and credentials must be ignored. Preserve `data/` and `frontend/`. Source ZIP does not include build output; npm distribution and deployment output may contain required compiled/generated files. Run `npm run package:source` to create exact source ZIP under `.staging/source-release/`.

Jika migrasi dari source lama, cadangkan snapshot dan aset manual, kemudian pastikan `frontend/assets/` and `frontend/favicon.svg` berisi aset sumber. Jangan hapus `public/` sebelum mencadangkan artifact rollback yang disetujui. Arsipkan `docs/audit-laporan.md`, `docs/audit-report.md`, `docs/refactor-report.md` di luar source aktif. `.gitignore` tidak otomatis menghapus file dari Git index:

```powershell
git ls-files -- public dist .env src/core/frontend-inventory.ts
git rm -r --cached --ignore-unmatch public dist
git rm --cached --ignore-unmatch .env src/core/frontend-inventory.ts
git status
```

Perintah tersebut hanya menghapus entry Git index, bukan file lokal atau riwayat Git. Review sebelum commit. Rotasi credential yang pernah terekspos. Jangan reset/hapus canonical data untuk membersihkan output build. See [.gitignore](.gitignore), [.dockerignore](.dockerignore) and [development guide](docs/DEVELOPMENT.md).

<a name="instalasi-dan-quick-start"></a>

## 🚀 Instalasi dan quick start

### Prasyarat

Siapkan Git, Node.js 24.x, dan npm 11–12. CI menggunakan Node 24.22.3 dan npm 12.0.1; ikuti `engines` serta lockfile. Python/Playwright dan Docker/Bun/Deno hanya diperlukan untuk gate terkait. Jalankan perintah dari root project; jangan bypass dependency policy. Panduan ini mengasumsikan clone yang berisi source kumulatif terbaru. URL repository mengikuti `package.json`; akses remote bergantung pada ketersediaan dan izin repository.

### Windows PowerShell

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
$env:TENRUSL_DATA_VERSION = 'v1.0.1-canonical.5'
Remove-Item Env:TENRUSL_RELEASE_CHECKSUM_SHA256 -ErrorAction SilentlyContinue
npm run data:prepare-candidate -- --version $env:TENRUSL_DATA_VERSION
if ($LASTEXITCODE -ne 0) { throw 'Candidate preparation failed' }
npm run data:validate-shards -- --version $env:TENRUSL_DATA_VERSION
if ($LASTEXITCODE -ne 0) { throw 'Invalid candidate' }
npm run dev
```

### Linux/macOS Bash

```bash
set -e
git clone https://github.com/kakrusliandika/TenRusl-API-Wilayah-Indonesia.git
cd TenRusl-API-Wilayah-Indonesia
node -v
npm -v
npm ci --include=dev --strict-peer-deps --engine-strict --strict-allow-scripts --legacy-peer-deps=false --force=false
npm run frontend:build
npm run validate:canonical
export NODE_ENV=development TENRUSL_DATA_VERSION=v1.0.1-canonical.5
unset TENRUSL_RELEASE_CHECKSUM_SHA256
npm run data:prepare-candidate -- --version "$TENRUSL_DATA_VERSION"
npm run data:validate-shards -- --version "$TENRUSL_DATA_VERSION"
npm run dev
```

`data:prepare-candidate` membuat kandidat lokal default jika belum ada, atau memvalidasi snapshot yang sudah tersedia. Perintah ini tidak menimpa snapshot immutable dan tidak memberi persetujuan production. Snapshot historis yang hilang harus dipulihkan dari artifact sebelumnya. Jika validasi gagal, periksa versi, checksum, dan perubahan sumber; jangan menimpa versi yang sama.

Buka halaman berikut setelah server siap:

| Halaman | URL lokal |
|---|---|
| 🏠 Home | `http://localhost:3000/` |
| 📚 Documentation | `http://localhost:3000/docs/` |
| 🧩 Playground | `http://localhost:3000/playground/` |
| 📥 Downloads | `http://localhost:3000/downloads/` |
| 🩺 API Health | `http://localhost:3000/api/v1/health` |

Jalankan smoke test berikut dari terminal kedua:

```bash
curl --fail-with-body http://127.0.0.1:3000/api/v1/health
curl --fail-with-body http://127.0.0.1:3000/api/v1/provinsi/6201
```

On Windows use `curl.exe` (not the PowerShell alias). Stop server with Ctrl+C. Untuk menjalankan hasil kompilasi setelah validasi kandidat, gunakan `npm run build` lalu `npm start`. Gunakan Node 24 dengan npm yang kompatibel. Lihat panduan lengkap: [Setup](docs/SETUP.md).

<a name="environment"></a>

## ⚙️ Environment

Gunakan environment variable pada shell saat menjalankan script. Node membaca `.env` melalui `--env-file-if-exists`, dengan environment proses sebagai prioritas. Script dan runtime lain mungkin tidak membaca `.env` otomatis; ekspor variabel yang dibutuhkan secara eksplisit. Checkout untuk quality gate dan source packaging harus bebas secret lokal.

Untuk menggunakan template lokal, salin hanya jika `.env` belum tersedia:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

```bash
[ -f .env ] || cp .env.example .env
```

Gunakan `NODE_ENV=development` dan `TENRUSL_DATA_VERSION=v1.0.1-canonical.5` untuk kandidat lokal. Jangan isi pin produksi dengan checksum lokal, dan jangan commit `.env`.

| Variable | Default / requirement |
|---|---|
| `NODE_ENV`, `PORT` | development, 3000 for local Node |
| `TENRUSL_VERSION` | 1.0.1 |
| `TENRUSL_DATA_VERSION` | `v1.0.1-canonical.5` lokal; versi eksplisit wajib untuk production/edge |
| `TENRUSL_RELEASE_CHECKSUM_SHA256` | empty locally; approved lowercase 64-hex catalog digest mandatory for production/edge |
| `TENRUSL_PUBLIC_DIR`, `TENRUSL_DATA_DIR` | `./public`, derived `public/data/<version>` |
| `TENRUSL_ASSET_ORIGIN` | unset locally; explicit validated HTTPS origin for edge/remote packaging |
| `TENRUSL_CACHE_ENABLED`, `TENRUSL_CACHE_TTL` | true, 3600 seconds |
| `TENRUSL_CACHE_MAX_SIZE`, `TENRUSL_CACHE_MAX_BYTES` | 1000 entries, 33554432 bytes (32 MiB) |
| `TENRUSL_MAX_QUERY_LENGTH`, `TENRUSL_MAX_SEARCH_RESULTS` | 100, 50 |
| `TENRUSL_CORS_ENABLED`, `TENRUSL_CORS_ORIGINS` | true, wildcard without credentials |
| `TENRUSL_RATE_LIMIT_ENABLED`, `TENRUSL_RATE_LIMIT_MAX_REQUESTS` | true, 100 weighted units |
| `TENRUSL_RATE_LIMIT_WINDOW_MS`, `TENRUSL_RATE_LIMIT_MAX_ENTRIES` | 60000 ms, 10000 identities |
| `TENRUSL_SEARCH_CONCURRENCY`, `TENRUSL_DOWNLOAD_CONCURRENCY`, `TENRUSL_LOOKUP_CONCURRENCY` | 2, 2, 4 |
| `TENRUSL_REQUEST_TIMEOUT_MS`, `TENRUSL_DOWNLOAD_TIMEOUT_MS` | 15000, 120000 |
| `TENRUSL_TRUSTED_PROXY_CIDRS` | empty; only actual trusted peers |

See [.env.example](.env.example) and [config.ts](src/core/config.ts). Edge config may intentionally use different cache limits. To test pinned extensions **locally** after validation, set digest in the same shell that starts the server:

```powershell
$env:TENRUSL_RELEASE_CHECKSUM_SHA256 = (Get-FileHash "public/data/$env:TENRUSL_DATA_VERSION/checksum.json" -Algorithm SHA256).Hash.ToLowerInvariant()
npm run data:validate-shards -- --version $env:TENRUSL_DATA_VERSION --sha256 $env:TENRUSL_RELEASE_CHECKSUM_SHA256
```

```bash
export TENRUSL_RELEASE_CHECKSUM_SHA256="$(node -p "require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync('public/data/'+process.env.TENRUSL_DATA_VERSION+'/checksum.json')).digest('hex')")"
npm run data:validate-shards -- --version "$TENRUSL_DATA_VERSION" --sha256 "$TENRUSL_RELEASE_CHECKSUM_SHA256"
```

Restart server after changing env. A local digest is test-only; never derive production trust from the origin it is intended to validate. Unpinned lookup extensions may return 503 by design.

<a name="workflow-development-dan-build-data"></a>

## 🔄 Workflow development dan build data

```bash
npm run frontend:build
npm run frontend:check
npm run lint
npm run typecheck
npm run build
npm run validate:canonical
npm run data:report
```

`frontend:build` generates and checks 28 routes, CSS/JS/SVG, catalog, OpenAPI, manifest, sitemap and inventory. `frontend:check` is read-only. Build emits Node and Worker; source CSS/JS edits require regeneration. Do not overwrite generated output manually. `data:report` measures completeness/attestation independently. Changes to bytes covered by snapshot checksum (including OpenAPI) require a new dataset version. Portal-only content and changelog require frontend/deployment regeneration, not a new dataset.

### Workflow Git sehari-hari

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
git add -- README.md
git commit -m "docs: update project documentation"
git push -u origin docs/readme-improvement
```

Contoh staging di atas khusus perubahan dokumentasi README; untuk fitur, stage path source/test yang benar-benar diubah. Buat pull request ke `main`, review diff, jalankan CI, lalu merge sesuai aturan repository. Jangan commit `.env`, `public/`, `dist/`, coverage, snapshot generated, atau evidence privat.

### Build kandidat baru

Apabila data canonical berubah, gunakan versi baru yang belum pernah dipublikasikan. Isi `FRESH_VERSION` dan `RELEASE_STAGE` dengan versi dan lokasi staging aktual yang dicetak generator:

```bash
npm run build:data -- --version "$FRESH_VERSION" --stage-only
npm run data:validate-shards -- --stage "$RELEASE_STAGE"
```

Review canonical parity, field evidence, source licensing and native tests. After independent approval only, use the stage publication command documented in [Setup](docs/SETUP.md#private-candidate-and-approved-publication). For evidence intake, comparison and dry-run field enrichment, follow [Data Quality](docs/DATA-QUALITY.md#reconciliation-and-enrichment). Registry changes must be transactional and reviewed; no invented metadata. Preserve old release for rollback.

### Rekonsiliasi data resmi dan pengayaan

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

## 📡 API reference

Base URL lokal: `http://127.0.0.1:3000/api/v1`. Domain publik belum ditetapkan. Hanya mendukung GET, HEAD dan OPTIONS; HEAD dan HTTP 304 tidak memiliki response body. Alias Inggris menggunakan engine yang sama. Kontrak lengkap tersedia di [API Reference](docs/API-REFERENCE.md) and [OpenAPI](docs/openapi.yaml).

| Path GET relatif terhadap base | Parameter / perilaku |
|---|---|
| `/`, `/meta` | Active metadata |
| `/health` | Sampled readiness, 200/503 |
| `/provinsi`, `/provinces` | Province list |
| `/provinsi/:id`, `/provinces/:id` | 4-digit detail |
| `/kabupaten`, `/regencies` | `provinsi_id` or `province_id` |
| `/kabupaten/:id`, `/regencies/:id` | 8-digit detail |
| `/kecamatan`, `/districts` | Province + regency parent IDs |
| `/kecamatan/:id`, `/districts/:id` | 12-digit detail |
| `/kelurahan`, `/villages` | Province + regency + district parent IDs |
| `/kelurahan/:id`, `/villages/:id` | 16-digit detail |
| `/search` | `q`, optional level/limit/ancestor scope |
| `/download/json`, `/download/csv`, `/download/ndjson` | Raw streamed attachments |
| `/lookup` | `kode_kemendagri` |
| `/kode-pos` | Five-digit `kode_pos`, attested matches |
| `/rukun-warga`, `/rukun-warga/:id` | Village ID list / RW detail |
| `/rukun-tetangga`, `/rukun-tetangga/:id` | RW ID list / RT detail |
| `/data-quality`, `/versions` | Pinned release coverage / configured pinned version |
| `/openapi.json` | Pinned raw OpenAPI document |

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

| Field | Tipe | Keterangan |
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

## 🔒 Errors cache dan security

| HTTP | Arti / penanganan |
|---:|---|
| 200 | Success; inspect envelope or attachment format |
| 204 | Accepted CORS preflight, not proof of route existence |
| 304 | Unchanged representation, reuse cached body; no JSON body |
| 400 | Invalid/missing input or parent mismatch; correct request |
| 403 | Denied preflight |
| 404 | Unknown API/record JSON or unknown web HTML; no soft 404 |
| 405 | Unsupported method |
| 413 | Payload too large |
| 429 | Rate limited; honor Retry-After and backoff |
| 500 | Internal failure, no stack disclosure |
| 503 | Unavailable/capacity/integrity/extension; inspect health and pin |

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

## 🖥️ Web Explorer

Frontend dihasilkan dari source: landing page, dokumentasi dengan sidebar/search/breadcrumb/TOC, Playground dan pusat unduhan. Statistik aktif berasal dari metadata. Mendukung ID/EN/AR, RTL, dark/light/system. Region Explorer menggunakan optgroup administratif dan ID stabil; Request Builder dan Search mempunyai state terpisah. Viewer menampilkan raw JSON, error, durasi, ukuran dan cancellation. Pusat unduhan memeriksa versi aktif, trust dan HEAD digest; metadata invalid menonaktifkan link. Full native browser acceptance masih membutuhkan evidence.

| Local route | Page |
|---|---|
| `/` | Home |
| `/docs/` | Docs overview, quickstart, installation, configuration, architecture |
| `/docs/api/` | API reference + 10 API pages |
| `/playground/` | Explorer, request builder, search |
| `/docs/examples/`, `/docs/database/` | Integration and schema |
| `/docs/data-quality/`, `/docs/security/`, `/docs/deployment/` | Operational guides |
| `/docs/testing/`, `/docs/changelog/`, `/docs/faq/` | Tests, release history and FAQ |
| `/downloads/` | Active dataset downloads |
| `/404.html` | True 404 with noindex and return links |

Gunakan server lokal, bukan membuka file HTML langsung. Branding menggunakan [logo](frontend/assets/logo.svg), [favicon](frontend/favicon.svg) and [asset provenance](frontend/ASSETS.md). Canonical origin masih null pada [site.json](frontend/site.json) sampai domain ditinjau.

<a name="download-dan-integritas"></a>

## 📦 Download dan integritas

Download uses active release, not hardcoded size/checksum. JSON is an object of level arrays, CSV a union of fields (array cells serialized JSON), NDJSON one record per line. GET returns streamed attachment; HEAD returns no body with `Repr-Digest` for the representation, not `Content-Digest`. Both use `sha-256=:base64:` syntax; GET `Content-Digest` covers transfer bytes. Confirm version against approved release metadata, verify full length and SHA-256 before use. If transfer aborts or hash mismatches, discard file; 200 alone is insufficient. Keep ID/code/postcode columns as text in spreadsheets.

Bash verification against the **local validated/pinned snapshot** (not a substitute for independent approval):

```bash
set -e
BASE=http://127.0.0.1:3000/api/v1
curl -fsSI "$BASE/download/csv"
curl --fail-with-body --max-time 120 "$BASE/download/csv" -o wilayah.csv.part
node --input-type=module -e 'import fs from "node:fs";import {createHash} from "node:crypto";const c=JSON.parse(fs.readFileSync("public/data/"+process.env.TENRUSL_DATA_VERSION+"/checksum.json","utf8"));const h=createHash("sha256").update(fs.readFileSync("wilayah.csv.part")).digest("hex");if(h!==c["download/all.csv"])throw Error("Digest mismatch");console.log(h)'
mv wilayah.csv.part wilayah.csv
```

PowerShell verification against the same validated local catalog:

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

For remote approved downloads, compare against the independently validated release catalog, not an arbitrary response from the same untrusted origin. Local generated CSV/JSON/NDJSON and checksum are not tracked source. Keep downloaded samples outside source gate checkout. The application itself verifies bytes before/during transfer. See [API reference](docs/API-REFERENCE.md#errors-caching-and-downloads).

<a name="testing-coverage-dan-performance"></a>

## 🧪 Testing coverage dan performance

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
npm run test
npm run test:release
npm run test:coverage
npm run test:secrets
node --test scripts/publish-release-safe.selftest.mjs
```

Ambang coverage native (agregat core) dari [vitest.config.ts](vitest.config.ts): lines 90%, branches 90%, statements 70%, functions 55%. Angka ini merupakan **persyaratan minimum**, bukan persentase hasil pengujian. Suite standar memisahkan dua release-only test; jalankan `test:release` untuk memverifikasi dataset kandidat. Patch regression terakhir menambah 19 test untuk cabang yang belum tercakup. Log native sebelum patch branch coverage terakhir menunjukkan 181 passed, 2 skipped dan branch coverage core 85,66%; hasil native setelah patch perlu dikonfirmasi. Tidak ada klaim coverage lulus tanpa laporan aktual. Browser diuji melalui suite terpisah:

```bash
python -m pip install playwright==1.57.0
python -m playwright install chromium firefox webkit
npm run test:browser
```

8.064 kombinasi pemeriksaan layout yang direncanakan across 28 routes, 3 locales, 4 theme/scheme pairs, 8 widths and 3 engines; 84 sampled screenshots. Browser atau engine yang belum terpasang menghasilkan BLOCKED/FAIL, bukan PASS. Lihat [Development](docs/DEVELOPMENT.md#browser-and-accessibility). Pada Windows, jika interpreter Python berbeda dengan pip:

```powershell
$env:TENRUSL_BROWSER_PYTHON = (py -3 -c "import sys; print(sys.executable)")
& $env:TENRUSL_BROWSER_PYTHON -m pip install playwright==1.57.0
& $env:TENRUSL_BROWSER_PYTHON -m playwright install chromium firefox webkit
npm run test:browser
```

Jalankan benchmark hanya terhadap server yang Anda kelola, dengan versi/pin dan batas request yang sesuai:

```bash
npm run test:load -- --origin http://127.0.0.1:3000 --version "$TENRUSL_DATA_VERSION" --requests 8 --concurrency 2 --downloads --report .staging/load.json
```

Report latency p50/p95/p99, throughput, errors, concurrency and transfer digest. Client RSS is not peak server memory. Collect server metrics separately. Remote load requires explicit authorization and correct version/pin. Do not load-test third parties. Jalankan pengukuran baru pada artifact dan runtime yang akan digunakan. Hasil benchmark lokal bukan SLA production.

<a name="cicd-dan-quality-gates"></a>

## 🔁 CI/CD dan quality gates

```bash
npm run check:secrets
npm run check:dependencies
npm run check:filesize -- --version "$TENRUSL_DATA_VERSION"
npm run package:source
npm run check:deployment -- --live-origin http://127.0.0.1:3000
npm run quality-gate -- --ci-candidate --native-docker --native-runtimes
```

[GitHub Actions](.github/workflows/ci.yml) uses clean checkout, strict npm ci, private candidate, build, native regression/coverage/browser/Docker, source archive and evidence upload. Candidate pin is for CI only. The machine-readable `.staging/ci-evidence/gate-results.json` separates individual native regression and V8 threshold outcomes, identifies the candidate checksum and records full versus candidate mode. Protected manually dispatched staging job verifies an already configured Cloudflare environment; workflow never deploys or approves production. Candidate mode filters only listed release-only blockers; mandatory failures/blocks still fail. Full `npm run quality-gate` requires official, native, hosted and production evidence. Exit 0 PASS, 1 FAIL, 2 BLOCKED. No skipping tests or lowering thresholds. Secret scanner is heuristic, not history scan. Run current dependency audits when connected, review findings. Stale provider staging outputs may need regeneration before deployment validation.

### Alur CI/CD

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

CI kandidat tidak melakukan promosi production otomatis. Cek workflow melalui tab Actions di GitHub, unduh artifact `tenrusl-candidate-evidence`, dan tinjau `gate-results.json` terhadap commit yang akan dirilis.

### Ringkasan perintah npm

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
| `npm run test:release` | Release-only HTTP dan shard tests |
| `npm run test:coverage` | V8 coverage dan threshold core |
| `npm run test:browser` | Browser matrix native |
| `npm run verify:native` | Native runtime smoke sesuai flag |
| `npm run test:secrets` / `npm run check:secrets` | Regression scanner dan secret scan |
| `npm run check:dependencies` / `npm run check:filesize` | Audit dependency dan budget ukuran |
| `npm run package:source` | ZIP source sesuai allowlist |
| `npm run check:deployment` | Validasi artifact, konfigurasi dan smoke jika origin disediakan |
| `npm run quality-gate` | Acceptance gate menyeluruh |

<a name="deployment"></a>

## ☁️ Deployment

**Deployment production memerlukan persetujuan independen.** Ikuti [panduan deployment](docs/DEPLOYMENT.md) untuk workflow lengkap dan versi/pin/origin yang disediakan operator. Pisahkan packaging, dry-run, staging, dan production. Konfigurasi provider yang tersedia di repository bukan bukti deployment live. Gunakan variabel aktual yang telah ditinjau; checksum kandidat lokal tidak boleh dianggap approval.

### Prasyarat deployment

Siapkan artifact release dan checksum yang telah ditinjau, target staging, serta akun/izin provider. Atur variabel berikut melalui environment build dan runtime masing-masing provider:

| Variable | Nilai |
|---|---|
| `NODE_ENV` | `production` untuk Node production |
| `TENRUSL_DATA_VERSION` | Versi yang akan diterapkan |
| `TENRUSL_RELEASE_CHECKSUM_SHA256` | Digest 64-heksadesimal yang ditinjau independen |
| `TENRUSL_ASSET_ORIGIN` | Origin distribusi HTTPS immutable untuk edge/remote adapter |
| `TENRUSL_RATE_LIMIT_ENABLED` | `true` untuk production/edge |

Jangan gunakan placeholder origin pada deployment nyata. Credential provider disimpan melalui pengaturan secret provider, bukan di source repository.

### Cloudflare First

```bash
npm run frontend:build
node scripts/build-deployment.mjs origin
# After approved distribution is available at TENRUSL_ASSET_ORIGIN:
node scripts/build-deployment.mjs worker
node scripts/build-deployment.mjs pages
npm run typecheck:cloudflare
npm run deploy:cloudflare:dry-run -- --env staging --var "TENRUSL_DATA_VERSION:$TENRUSL_DATA_VERSION" --var "TENRUSL_RELEASE_CHECKSUM_SHA256:$TENRUSL_RELEASE_CHECKSUM_SHA256" --var "TENRUSL_ASSET_ORIGIN:$TENRUSL_ASSET_ORIGIN"
```

Output origin `.staging/distribution-origin/` berisi path versi immutable dan file besar. Worker `.staging/worker-public` menggunakan ASSETS dan shared engine; Pages `.staging/pages-public` berisi bundle `_worker.js`. Provider harus memperoleh binding versi, pin dan origin eksplisit; environment shell tidak otomatis menjadi binding runtime. Origin data terpisah harus HTTPS, tanpa redirect, dengan byte yang tepat dan quota protection. Jangan mengekspos raw canonical source. Lihat [static CDN](adapters/static-cdn/README.md) and [wrangler.jsonc](wrangler.jsonc).

Setelah artifact dan pin disetujui untuk **staging**, operator berwenang dapat menjalankan deploy Worker berikut dari shell Bash yang sudah memuat tiga variabel reviewed di atas (Wrangler harus terautentikasi):

```bash
npm run deploy:cloudflare -- --env staging \
  --var "TENRUSL_DATA_VERSION:$TENRUSL_DATA_VERSION" \
  --var "TENRUSL_RELEASE_CHECKSUM_SHA256:$TENRUSL_RELEASE_CHECKSUM_SHA256" \
  --var "TENRUSL_ASSET_ORIGIN:$TENRUSL_ASSET_ORIGIN"
```

Untuk Cloudflare Pages, gunakan artifact `.staging/pages-public` pada project Pages yang telah dikonfigurasi, beserta binding/env yang cocok. Tidak ada deploy otomatis dari CI ini. Lihat [panduan Worker dan Pages](docs/DEPLOYMENT.md#cloudflare-workers-and-pages) untuk detail. Endpoint production hanya boleh dipromosikan setelah acceptance selesai.

### Node / Docker / Bun / Deno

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

### Serverless dan hosting lainnya

| Platform | Konfigurasi / panduan |
|---|---|
| Vercel | [vercel.json](vercel.json), `node scripts/build-deployment.mjs vercel`, `.vercel/output` |
| Netlify | [netlify.toml](netlify.toml), `node scripts/build-deployment.mjs netlify`, `.staging/netlify-public` |
| VPS/Nginx | [Guide](adapters/vps-nginx/README.md), [nginx example](config/nginx.conf.example) |
| Fly.io | [Guide](adapters/flyio/README.md), [fly.toml](fly.toml) |
| Koyeb | [Guide](adapters/koyeb/README.md), root Dockerfile |
| Railway | [Guide](adapters/railway/README.md), [railway.json](railway.json), Dockerfile |
| Render | [Guide](adapters/render/README.md), [render.yaml](render.yaml), Dockerfile |

Vercel dan Netlify memerlukan versi, pin dan remote asset origin yang cocok pada build/runtime. `TENRUSL_DEPLOY_BUILD_RELEASE=1` mengizinkan private rebuild, bukan publication. Provider Docker harus memasok version/pin sebagai build arguments dan runtime variables; apabila tidak didukung, gunakan image terverifikasi yang dibangun terpisah jika tersedia. Tinjau kapasitas dan staging. Hindari bypass origin, rewriting HTML provider, serta forwarding yang tidak dipercaya.

<a name="staging-approval-dan-rollback"></a>

## 🛡️ Staging approval dan rollback

1. Prepare new candidate and validate full canonical parity, exact inventory and digest. Review data provenance and unresolved gaps.
2. Independently review checksum, app/version, artifact, sources, compatibility, native evidence and security. No local self-generated pin counts as approval.
3. Publish reviewed distribution to separate immutable origin, package matching app, configure explicit staging bindings. Verify actual origin bytes and application behavior separately.
4. Run native Node/Docker/Bun/Deno, browser, coverage, Cloudflare dry run and hosted CI. Configure protected staging variables `TENRUSL_STAGING_DATA_VERSION`, `TENRUSL_STAGING_CHECKSUM_SHA256`, `TENRUSL_ASSET_ORIGIN`, `TENRUSL_EDGE_ORIGIN`. Use workflow dispatch only after configured staging is ready.
5. Run `npm run check:deployment -- --live-origin "$TENRUSL_EDGE_ORIGIN"` and authorized staging load, capture actual latency/error/CPU/RSS, digest and rollback evidence. All mandatory gates must pass. Approve production manually.
6. Retain previous approved matching app artifact/image, version, checksum, origin. Rollback switches them together, restarts incompatible caches, rechecks health/meta/region/search/404/CSP/downloads and traffic metrics. Never modify immutable snapshot in place.

Verifikasi provider, promosi production, dan rollback harus dibuktikan pada environment target. See [Security](SECURITY.md), [Development](docs/DEVELOPMENT.md), [Deployment](docs/DEPLOYMENT.md).

<a name="troubleshooting"></a>

## 🔧 Troubleshooting

| Gejala | Solusi |
|---|---|
| npm ci/engine failure | Verify Node 24/npm 11–12, exact lock and install policy; no bypass |
| Missing generated inventory | `npm run frontend:build`, then rebuild/typecheck |
| Foreign file / symlink | Review unexpected paths, move out of source, do not relax allowlist |
| Snapshot mismatch or already exists | Validate correct version; preserve old artifact; use new version for changed bytes |
| Missing production pin | Supply independently reviewed version and checksum; do not disable gate |
| Lookup/data-quality 503 | Check active release, pin and extension artifact; unpinned local extension may be unavailable |
| HTTP 400 | Correct ID format, required parents, query keys and aliases |
| Same city/regency name | Use `jenis`, parent and string `id`; never deduplicate by name |
| HTTP 429/503 during load | Respect backoff, scope search, check limits and capacity; no production bypass |
| 304/HEAD JSON parse error | These responses have no body; use cached representation or headers |
| Digest mismatch/partial file | Discard file, investigate origin/version/pin; never change expected hash to match |
| Browser unavailable | Install Python Playwright pada interpreter yang sama dan ketiga engine browser |
| `TS2769` pada konfigurasi Vitest | Pastikan patch typing `vitest.config.ts` telah diterapkan; jalankan typecheck ulang |
| `test:coverage` gagal | Periksa `coverage/index.html` dan `coverage/coverage-final.json`; tambah regression test, jangan turunkan threshold |
| `tracked-file-missing` | Tinjau `git ls-files --deleted`; restore file penting atau stage penghapusan yang disengaja |
| `public/data` ENOENT | `npm run data:prepare-candidate`, lalu validasi versi `.5`; pulihkan versi historis bila diperlukan |
| Stale deployment/CSP | Regenerate frontend and platform artifacts from same source and approved release |
| Source archive includes old docs or secret | Archive historical reports, untrack generated files, remove local secrets from gate checkout |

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
| Architecture | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| Database | [docs/DATABASE.md](docs/DATABASE.md) |
| Data quality | [docs/DATA-QUALITY.md](docs/DATA-QUALITY.md) |
| API reference | [docs/API-REFERENCE.md](docs/API-REFERENCE.md) |
| OpenAPI | [docs/openapi.yaml](docs/openapi.yaml) |
| Setup | [docs/SETUP.md](docs/SETUP.md) |
| Development | [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) |
| Deployment | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| Asset provenance | [frontend/ASSETS.md](frontend/ASSETS.md) |
| Security | [SECURITY.md](SECURITY.md) |
| Release history | [CHANGELOG.md](CHANGELOG.md) |

Panduan Markdown merupakan dokumentasi teknis, sedangkan JSON halaman frontend adalah presentasi lokal dalam tiga bahasa. Sinkronkan keduanya dengan script dan kontrak OpenAPI.

<a name="sumber-data-dan-lisensi"></a>

## 📜 Sumber data dan lisensi

Canonical provenance is recorded in `data/registry/sources.json`, identity in `ids.json`, changes in `migrations.json`. Consult reviewed sources and effective dates; official reference intake remains unresolved. Potential reconciliation sources include [Kemendagri JDIH](https://jdih.kemendagri.go.id/), [JDIH BPK](https://peraturan.bpk.go.id/), [BPS](https://www.bps.go.id/), [Satu Data](https://data.go.id/) and [Pos Indonesia](https://kodepos.posindonesia.co.id/). These links are reference starting points, not evidence that every record was authenticated. Preserve attribution and verify source-specific permissions/licenses before republication. Software is MIT per [LICENSE](LICENSE); its data attribution notice references CC BY 4.0. That notice does not independently establish rights or accuracy for every imported record. Third-party components retain their licenses; [asset notes](frontend/ASSETS.md) document flags and logo. No warranty of official completeness or uptime.

<a name="roadmap"></a>

## 🗺️ Roadmap

| Area | Status / sasaran |
|---|---|
| REST API hierarki, pencarian, download, cache | Implementasi tersedia |
| Web Explorer, dokumentasi, ID/EN/AR | 28 route tersedia; full browser acceptance perlu bukti |
| Node.js dan Vitest | Native regression telah dijalankan sebelumnya; ulangi pada commit terbaru |
| V8 coverage | Threshold core tetap 90% lines/branches; hasil native patch terbaru perlu dikonfirmasi |
| Kode BPS, luas wilayah, RW/RT | Pengayaan dan rekonsiliasi berbasis sumber resmi berlanjut |
| Runtime dan provider | Verifikasi native Docker/Bun/Deno/edge serta preview per provider |
| Hosted CI/CD | Evidence exact commit, version dan digest |
| Production | Persetujuan independen setelah seluruh gate wajib terpenuhi |

---

<p align="center">
  <img src="frontend/assets/logo.svg" width="40" height="40" alt="TenRusl">
</p>
<p align="center"><strong>TenRusl · Indonesia Region API</strong></p>
<p align="center">Dibangun untuk integrasi data wilayah yang terstruktur, transparan, dan dapat diverifikasi.</p>
<p align="center"><a href="#top">Kembali ke atas ↑</a> · <a href="LICENSE">MIT License</a> · <a href="SECURITY.md">Security</a></p>