# ☁️ Penerapan dan penerimaan rilis — Cloudflare First

[Persiapan](SETUP.md) · [Pengembangan](DEVELOPMENT.md) · [Keamanan](../SECURITY.md) · [Arsitektur](ARCHITECTURE.md)

## 📋 Siklus rilis dan input

Aplikasi 1.0.1, API v1, skema 2, kandidat lokal `v1.0.1-canonical.5` adalah identitas berbeda. Repository ini tidak memberikan persetujuan produksi. Siapkan rilis immutable baru, validasi kesetaraan, inventaris dan SHA-256 persis, tinjau provenance, kompatibilitas, keamanan dan bukti native secara independen. Setujui byte katalog checksum yang persis, bukan sekadar versi. Gunakan [prosedur publikasi](SETUP.md#private-candidate-and-approved-publication). Jangan menimpa versi terpublikasi atau menyalin pin runtime dari origin jarak jauh. Simpan aplikasi/rilis/origin/checksum sebelumnya untuk rollback.

Atur nilai berikut pada build **dan runtime** jika diperlukan; contoh mengasumsikan variabel shell memuat nilai yang ditinjau independen (PowerShell menggunakan `$env:NAME`).

| Variabel | Kontrak |
|---|---|
| `NODE_ENV` | production untuk Node produksi |
| `TENRUSL_DATA_VERSION` | Rilis yang dipilih secara eksplisit |
| `TENRUSL_RELEASE_CHECKSUM_SHA256` | SHA-256 heksadesimal huruf kecil 64 karakter dari `checksum.json`, disetujui |
| `TENRUSL_ASSET_ORIGIN` | Root HTTPS immutable eksplisit, terpisah dari aplikasi; wajib untuk edge/adapter jarak jauh |
| `TENRUSL_PUBLIC_DIR`, `TENRUSL_DATA_DIR` | Path lokal Node/Bun/Deno; default `public/` dan data berversi |
| `TENRUSL_RATE_LIMIT_ENABLED` | true untuk produksi/edge |
| `TENRUSL_TRUSTED_PROXY_CIDRS` | Hanya peer tepercaya aktual, default kosong |
| `TENRUSL_DEPLOY_BUILD_RELEASE` | `1` mengizinkan rebuild privat saat snapshot belum ada; pin yang ditinjau tetap wajib cocok |

Jangan simpan token penyedia di sumber, argumen build, aset publik atau bukti. Pin adalah digest publik, bukan kredensial, tetapi harus dikendalikan independen. Bangun dari sumber bersih sesuai [Persiapan](SETUP.md), bukan ZIP direktori kerja. Validasi batas artefak, CPU, memori dan biaya target aktual sebelum menyediakan layanan. Adanya konfigurasi penyedia bukan bukti dukungan hosted.

## 📦 Origin distribusi terpisah

```bash
npm run frontend:build
# Pasok dahulu TENRUSL_DATA_VERSION dan TENRUSL_RELEASE_CHECKSUM_SHA256 yang ditinjau.
node scripts/build-deployment.mjs origin
```

Output `.staging/distribution-origin/` berisi `data/<version>/...`, bukan sumber kanonis. Host hanya output disetujui pada origin HTTPS immutable terpisah dengan byte persis, MIME benar, tanpa redirect, kebijakan akses/abuse dan aturan cache. Objek download/tree besar berada di origin distribusi; aplikasi menolak akses `/data/` dan manifest routing langsung. Validasi origin terpisah dari smoke aplikasi. Jika snapshot lokal tidak ada, packaging dapat memakai `TENRUSL_DEPLOY_BUILD_RELEASE=1` untuk mereproduksi kandidat privat terhadap pin yang sudah disetujui; tidak dapat menyetujui atau mempublikasikan otomatis. Lihat [CDN statis](../adapters/static-cdn/README.md).

<a name="cloudflare-workers-and-pages"></a>

## ☁️ Cloudflare Workers dan Pages

Worker memakai `adapters/cloudflare-worker/index.ts`, binding ASSETS, `.staging/worker-public` dan `run_worker_first`. Pages Advanced Mode membundel `_worker.js` dari `adapters/cloudflare-pages/index.ts` di `.staging/pages-public`. Aset lokal meliputi shard runtime; routing distribusi memetakan objek besar ke origin tervalidasi. Tinjau batas aset penyedia menurut [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) resmi. Pertahankan byte/CSP; tanpa mutasi HTML penyedia. Variabel staging dan produksi disediakan eksplisit; ekspor shell saja tidak mengisi binding Worker.

```bash
npm run frontend:build
node scripts/build-deployment.mjs worker
node scripts/build-deployment.mjs pages
npm run typecheck:cloudflare
npm run deploy:cloudflare:dry-run -- --env staging --var "TENRUSL_DATA_VERSION:$TENRUSL_DATA_VERSION" --var "TENRUSL_RELEASE_CHECKSUM_SHA256:$TENRUSL_RELEASE_CHECKSUM_SHA256" --var "TENRUSL_ASSET_ORIGIN:$TENRUSL_ASSET_ORIGIN"
```

Dry run bukan deployment. Hanya operator berizin boleh mempublikasikan artefak yang ditinjau ke staging terkonfigurasi. Produksi memerlukan persetujuan terpisah dan bukti smoke native. Konfigurasikan WAF/CDN ingress, TLS, identitas client tepercaya, batas koneksi/search/download dan isolasi origin. Rate limit per instance bukan global. Jangan membuka artefak mentah belum disetujui atau memakai pin kandidat sebagai persetujuan produksi.

## 🐳 Node, Docker dan hosting mandiri

Node menjalankan hasil kompilasi `npm run build` lalu `npm start` dengan rilis immutable yang cocok di `public/data/<version>/`. Gunakan supervisor proses, akun terbatas, artefak read-only, ingress tepercaya dan graceful shutdown. Untuk Compose lokal, pasok versi/pin yang ditinjau dahulu (juga argumen build Docker):

```bash
docker compose config
docker compose build
docker compose up -d
docker compose ps
```

Dockerfile membangun dari input sumber eksplisit, menghasilkan snapshot dan memvalidasi pin; image runtime hanya berisi transport Node/core dan aset publik yang diperlukan. Runtime tetap membutuhkan pin yang disuntikkan independen. `docker compose --profile proxy up -d` menambah Nginx lokal, kepercayaan peer privat tetap, port host loopback. Hentikan dengan `docker compose down`. Pin digest base image yang disetujui dengan `TENRUSL_NODE_IMAGE` jika diperlukan; jangan masukkan secret ke image. Konfigurasi Nginx adalah contoh HTTP, bukan TLS siap pakai. Lihat [panduan VPS](../adapters/vps-nginx/README.md).

<a name="other-runtimes-and-providers"></a>

## 🌐 Runtime dan penyedia lain

| Target | Build/start atau artefak | Panduan / batasan |
|---|---|---|
| Bun | `npm run start:bun` | public/data lokal; smoke native `verify:native -- --bun` |
| Deno | `npm run start:deno` | `deno.json` lokal berizin minimum; port tetap 3000; task remote deploy sengaja gagal |
| Vercel | `node scripts/build-deployment.mjs vercel` | `.vercel/output`, fungsi Node + statis; origin/pin jarak jauh eksplisit |
| Netlify | `node scripts/build-deployment.mjs netlify` | `.staging/netlify-public`, adapter edge; tanpa pemrosesan HTML |
| Fly.io | Image Docker | [Fly.io](../adapters/flyio/README.md) |
| Koyeb | Image Docker | [Koyeb](../adapters/koyeb/README.md) |
| Railway | Dockerfile | [Railway](../adapters/railway/README.md) |
| Render | Dockerfile | [Render](../adapters/render/README.md) |

Untuk Vercel/Netlify, atur variabel build/runtime secara eksternal (termasuk origin disetujui), gunakan preview/staging sebelum produksi. Vercel Build Output API dihasilkan packager; path publikasi Netlify dan deklarasi edge function ada di `netlify.toml` dan adapter. CDN statis tidak otomatis menyediakan REST dinamis. Bangun frontend sebelum packaging langsung. Untuk Bun/Deno gunakan lingkungan proses nyata, bukan asumsi loader `.env`. Izin Deno membatasi read ke `./public` dan jaringan ke alamat task; ubah hanya dengan review izin.

## 🧪 Validasi, CI dan rollback

```bash
npm run data:validate-shards -- --version "$TENRUSL_DATA_VERSION" --sha256 "$TENRUSL_RELEASE_CHECKSUM_SHA256"
npm run verify:native -- --node --docker --bun --deno --version "$TENRUSL_DATA_VERSION"
npm run check:deployment -- --version "$TENRUSL_DATA_VERSION" --live-origin "$TENRUSL_EDGE_ORIGIN"
```

### Bukti per target (jalankan berurutan)

| Target | Penerimaan wajib di luar konfigurasi statis |
|---|---|
| Cloudflare Workers | Build aset Worker persis; dry-run staging, smoke Worker preview/staging berizin, verifikasi origin distribusi dan batas edge terpisah. |
| Cloudflare Pages | Build Advanced Mode, verifikasi `_worker.js`, `_routes.json` dan kesetaraan aset; smoke preview/staging Pages. |
| Node / Docker | Node 24 native loopback dan container non-root HTTP/TLS; penolakan pin, integritas transfer penuh, shutdown; validasi Compose pada host target. |
| Bun / Deno | Versi runtime aktual, izin minimum, penolakan startup mode produksi terisolasi, smoke dan shutdown. |
| Vercel / Netlify | Build output penyedia persis; smoke preview/staging dan verifikasi origin jarak jauh/streaming; log build terpisah. |
| Railway / Render / Fly.io / Koyeb / VPS | Image/config ditinjau, health staging, TLS ingress dan kuota, smoke per target dan latihan rollback. |
| CDN statis | Kesetaraan byte/digest origin immutable saja; tanpa penerimaan REST dinamis bila adapter belum dikonfigurasi. |

Untuk setiap preview/staging HTTPS berizin jalankan perintah terpisah (ganti `cloudflare-worker` dan origin dengan target aktual; tidak melakukan deployment otomatis):

```bash
npm run verify:native -- --version "$TENRUSL_DATA_VERSION" --preview-target cloudflare-worker --preview-origin "$TENRUSL_EDGE_ORIGIN" --authorize-preview
```

Label preview yang diizinkan: `cloudflare-worker`, `cloudflare-pages`, `vercel`, `netlify`, `railway`, `render`, `fly`, `koyeb`, `vps`. Label operator tidak membuktikan identitas penyedia. Bukti `.staging/ci-evidence/<target>-preview.json` mencatat versi, pin, URL, waktu dan hasil HTTP; kumpulkan identitas build/runtime penyedia terpisah. Pin/artefak/runtime hilang atau izin tidak eksplisit berarti BLOCKED. Native Node/Bun/Deno memakai anggaran 500 unit terisolasi dan probe startup mode produksi; default produksi tidak berubah. Pada Windows terminasi proses berbeda dari sinyal graceful POSIX; catat platform dan hasil. Docker membutuhkan Node 24 dan UID non-root.

Smoke membandingkan byte/digest 28 rute HTML dan aset statis (termasuk modul Excel), memeriksa path privat dan CSP, serta unduhan JSON/CSV/NDJSON penuh terhadap inventaris rilis lokal terpilih. Injeksi/minifikasi HTML penyedia atau byte artefak tidak cocok akan gagal; jangan melemahkan CSP atau mematikan validasi. HEAD adalah metadata/ketersediaan, bukan checksum payload baru. Smoke penuh memakai kuota dan bandwidth besar; gunakan jendela pengujian terkendali atau anggaran staging terisolasi lewat konfigurasi berizin, bukan menonaktifkan proteksi produksi. Kegagalan origin dan pembatalan diuji dengan fixture terkendali; jangan sengaja mengganggu origin live. Verifikasi HTTPS, WAF, batas memori, CPU, bandwidth dan aset penyedia sesuai dokumentasi dan paket aktual saat deployment.

Gunakan origin aplikasi berizin, bukan origin data statis. Validator memeriksa distribusi terkonfigurasi secara terpisah (byte/digest), smoke HTTP aplikasi, versi, conditional request, header keamanan dan unduhan. Output staging usang perlu dibangun ulang, bukan disembunyikan. CI memakai `TENRUSL_STAGING_DATA_VERSION`, `TENRUSL_STAGING_CHECKSUM_SHA256`, `TENRUSL_ASSET_ORIGIN`, `TENRUSL_EDGE_ORIGIN` di lingkungan staging terlindungi. Job edge workflow-dispatch opsional pada main memverifikasi staging yang sudah ada, tanpa deployment/promosi otomatis. Atur proteksi GitHub terpisah. Pin kandidat CI untuk pengujian saja.

Wajibkan seluruh gerbang, rekonsiliasi referensi resmi, review keamanan, runtime/browser/cakupan native, CI terhost dan benchmark staging berizin. Gunakan `npm run test:load -- --origin "$TENRUSL_EDGE_ORIGIN" --authorize-load --downloads --report .staging/load.json` hanya pada staging terkendali. Catat commit, versi, digest, identitas artefak, penyedia, latensi/error/metrik sumber daya dan reviewer. Kumpulkan memori server independen. Persetujuan produksi manual berbasis bukti. BLOCKED bukan PASS.

Latihan rollback: pertahankan image/artefak aplikasi immutable sebelumnya, versi, checksum dan origin yang disetujui. Ganti seluruhnya bersama; bersihkan/restart cache instance tak kompatibel, verifikasi health, meta, wilayah/alias/search representatif, 404, CSP, digest HEAD/GET dan unduhan penuh. Amati tingkat error dan sumber daya sebelum pengalihan trafik. Jangan perbaiki rilis immutable di tempat; koreksi memerlukan versi baru. Rollback native/live belum diverifikasi dalam patch dokumentasi ini.

## 🚀 Panduan operator dan batas promosi

1. Siapkan build bersih dan versi/pin yang ditinjau independen. Simpan kredensial target/origin di luar sumber. Isi canonical origin `frontend/site.json` hanya setelah domain HTTPS publik ditinjau; bangun ulang frontend dan paket.
2. Kemas/verifikasi origin distribusi immutable; publikasikan byte disetujui ke storage/CDN terkonfigurasi. Uji origin dan aplikasi terpisah.
3. Kemas adapter pilihan; tinjau HTML/aset persis, termasuk `excel.js`. Verifikasi runtime native dan staging. `verify:native` memerlukan flag pilihan eksplisit.
4. Gunakan alur staging/preview pada proyek penyedia disetujui. Perintah npm `deploy:vercel` dan `deploy:netlify` meminta produksi (`--prod`), bukan preview; `deploy:deno` sengaja belum terkonfigurasi. Jangan pakai sebagai dry-run.
5. Kumpulkan identitas penyedia, digest build/image, identitas lingkungan, pin, commit/run CI, smoke dan bukti load berizin. Penerimaan Excel browser membutuhkan HTTPS/localhost, versi/digest persis dan semua scope/level; smoke HTTP saja tidak cukup.
6. Tinjau data resmi dan otorisasi produksi terpisah. Promosikan aplikasi/artefak, versi, origin dan pin disetujui bersama. Jika terblokir, tetap NO-GO. Untuk rollback, pulihkan kombinasi sebelumnya dan periksa health/meta, frontend, unduhan dan metrik.

### Contoh bukti target

```bash
# Jalankan dari sumber bersih setelah mengatur variabel yang ditinjau dan origin staging berizin.
npm run verify:native -- --node --docker --bun --deno --version "$TENRUSL_DATA_VERSION"
npm run check:deployment -- --version "$TENRUSL_DATA_VERSION" --live-origin "$TENRUSL_EDGE_ORIGIN"
npm run verify:native -- --version "$TENRUSL_DATA_VERSION" --preview-target cloudflare-pages --preview-origin "$TENRUSL_EDGE_ORIGIN" --authorize-preview
```

Ganti `cloudflare-pages` dengan target diizinkan yang cocok pada setiap verifikasi; origin harus benar-benar deployment berizin tersebut. Jangan menyimpulkan kesiapan penyedia dari label atau mengunggah kandidat sebagai produksi. Lihat [bukti CI](DEVELOPMENT.md) dan [README](../README.md#deployment).
