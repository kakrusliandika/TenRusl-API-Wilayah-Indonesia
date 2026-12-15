# 🚀 Persiapan — Checkout bersih dan kandidat lokal

[README](../README.md) · [Pengembangan](DEVELOPMENT.md) · [Penerapan](DEPLOYMENT.md)

## 📋 Prasyarat

- Git, Node.js 24.x (CI 24.22.3), npm 11–12 (CI 12.0.1). Gunakan lockfile dan kebijakan script instalasi proyek.
- Python 3.12, Playwright 1.57.0 dan tiga engine browser untuk pengujian native; Docker, Bun dan Deno hanya untuk gerbang terkait.
- `data/` kanonis dan `frontend/` harus tersedia. `public/`, `dist/` dan inventaris hasil build tidak diperlukan saat clone. Gunakan root proyek, bukan folder API lama.

## ⌨️ Windows PowerShell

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
# Pin uji lokal saja; bukan persetujuan produksi.
$env:TENRUSL_RELEASE_CHECKSUM_SHA256 = (Get-FileHash "public/data/$env:TENRUSL_DATA_VERSION/checksum.json" -Algorithm SHA256).Hash.ToLowerInvariant()
npm run data:validate-shards -- --version $env:TENRUSL_DATA_VERSION --sha256 $env:TENRUSL_RELEASE_CHECKSUM_SHA256
if ($LASTEXITCODE -ne 0) { throw 'Invalid local test pin' }
npm run dev
```

## ⌨️ Linux/macOS Bash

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
export TENRUSL_RELEASE_CHECKSUM_SHA256="$(node -p "require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync('public/data/'+process.env.TENRUSL_DATA_VERSION+'/checksum.json')).digest('hex')")"
npm run data:validate-shards -- --version "$TENRUSL_DATA_VERSION" --sha256 "$TENRUSL_RELEASE_CHECKSUM_SHA256"
npm run dev
```

Buka `http://localhost:3000/` atau akses `http://127.0.0.1:3000/api/v1/health` dan `/api/v1/provinsi/6201` di terminal kedua. `npm run build` dilanjutkan `npm start` menjalankan hasil kompilasi Node. Hentikan dengan Ctrl+C. Pertahankan snapshot tidak valid untuk investigasi atau arsip; jangan menimpa versi immutable. `data:prepare-candidate` adalah alat pengujian lokal yang memvalidasi snapshot yang sudah ada dan menolak regenerasi implisit rilis terpin/produksi atau historis yang hilang. Ini bukan persetujuan. Pin uji lokal memungkinkan pemeriksaan ekstensi terpin dan Excel.

## ⚙️ Lingkungan dan kepercayaan

Lihat [.env.example](../.env.example). Ekspor variabel di shell atau salin template ke `.env` yang diabaikan Git untuk Node lokal (`Copy-Item .env.example .env` atau `cp .env.example .env`, hanya jika belum ada). Script npm data/gerbang menggunakan lingkungan proses yang diekspor, tidak otomatis membaca `.env`. Lingkungan nyata diutamakan oleh loader `.env` Node. Utamakan ekspor shell bersih untuk pengujian; jangan kemas `.env`. Untuk menguji ekstensi terpin secara lokal setelah validasi shard:

```powershell
$env:TENRUSL_RELEASE_CHECKSUM_SHA256 = (Get-FileHash "public/data/$env:TENRUSL_DATA_VERSION/checksum.json" -Algorithm SHA256).Hash.ToLowerInvariant()
npm run data:validate-shards -- --version $env:TENRUSL_DATA_VERSION --sha256 $env:TENRUSL_RELEASE_CHECKSUM_SHA256
```

```bash
export TENRUSL_RELEASE_CHECKSUM_SHA256="$(node -p "require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync('public/data/'+process.env.TENRUSL_DATA_VERSION+'/checksum.json')).digest('hex')")"
npm run data:validate-shards -- --version "$TENRUSL_DATA_VERSION" --sha256 "$TENRUSL_RELEASE_CHECKSUM_SHA256"
```

Restart server agar memakai nilai baru. Digest lokal ini menguji byte, **bukan** persetujuan independen. Tanpa pin, ekstensi lookup/data-quality/versions/OpenAPI dapat merespons 503. Produksi/edge membutuhkan versi eksplisit, checksum yang ditinjau independen, rate limiting aktif dan origin yang benar; lihat [Penerapan](DEPLOYMENT.md).

<a name="private-candidate-and-approved-publication"></a>

## 📦 Kandidat privat dan publikasi yang disetujui

Untuk menyiapkan rilis baru, pilih versi baru (jangan gunakan ulang snapshot), bangun dengan `npm run build:data -- --version "$FRESH_VERSION" --stage-only`, lalu gunakan path staging aktual yang dicetak dengan `npm run data:validate-shards -- --stage "$RELEASE_STAGE"`. Tinjau cakupan, kesetaraan kanonis, kompatibilitas dan seluruh bukti rilis. Hanya setelah persetujuan independen, publikasikan melalui `npm run build:data -- --stage "$RELEASE_STAGE" --publish --compatibility-verified --sha256 "$APPROVED_SHA256"`. Variabel disediakan operator. `--allow-local-checksum` dan pin eksternal saling eksklusif. Jangan publikasikan artefak publik dari pengujian lokal.

Lihat [kualitas data](DATA-QUALITY.md) untuk penerimaan referensi resmi dan [pengembangan](DEVELOPMENT.md) untuk pengujian native. [Penerapan](DEPLOYMENT.md) adalah panduan operasional origin, Worker/Pages, Docker, packaging penyedia dan rollback.

## 📊 Excel dan uji portal

Buka `/`, `/docs/`, `/playground/` dan `/downloads/` pada localhost. Tautan GitHub bersama berada setelah pemilih tema. Di Unduhan, muat data Excel, pilih wilayah dan level, lalu ekspor `.xlsx` asli. Verifikasi versi worksheet Metadata dan digest CSV sumber. Lihat [Excel dalam README](../README.md#download-excel). Browser membutuhkan HTTPS atau localhost/Web Crypto. Restart setelah perubahan versi atau pin. Jangan salin `.env` ke ZIP sumber; jalankan gerbang dari checkout bersih dengan lingkungan proses eksplisit.
