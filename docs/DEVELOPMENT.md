# 🧪 Pengembangan, pengujian dan gerbang mutu

[README](../README.md) · [Persiapan](SETUP.md) · [Penerapan](DEPLOYMENT.md) · [Keamanan](../SECURITY.md)

## 🔄 Alur kerja harian

Bekerja pada branch bersih menggunakan Node 24.x/npm 11–12 dan lockfile persis. Ikuti [Persiapan](SETUP.md) untuk kandidat. Edit sumber yang dilacak, bukan `public/`, `dist/`, inventaris hasil build atau `.staging/`. Edit frontend di `frontend/`, label bersama di `src/core/i18n.ts`, spesifikasi endpoint di `docs/openapi.yaml`. Edit data memerlukan transaksi registry dan bukti yang ditinjau. Pertahankan ID string, nama kanonis, jenis administratif dan induk. Uji seluruh konsumen perubahan bersama. Pengembangan tidak otomatis menyetujui rilis.

```bash
npm run frontend:build
npm run frontend:check
npm run lint
npm run typecheck
npm run build
npm run validate:canonical
npm run data:report
```

`frontend:build` menghasilkan/memeriksa output; `frontend:check` hanya baca. `build` mengompilasi Node dan Worker. `build:node` dan `build:worker` adalah target terpisah dengan prasyarat frontend. `npm run dev` memantau entry TypeScript Node; jalankan generator setelah edit JSON/CSS/JS. `npm run typecheck:all` juga memerlukan tipe Bun, Deno dan Wrangler. Versi dependency dan izin instalasi ada di package/lockfile; jangan tambah override allow-all global, `--force`, legacy peer atau bypass engine. `npm audit` dan `npm audit --omit=dev` membutuhkan advisory terkini; tinjau temuan dan jangan klaim scan offline bersih.

## 🧪 Tingkatan regresi

Siapkan kandidat terkonfigurasi dan ekspor pin uji lokal seperti di [Persiapan](SETUP.md). Perintah berikut berasal dari [package.json](../package.json):

```bash
npm run test:api
npm run test:security
npm run test:headers
npm run test:cache
npm run test:data
npm run test:shards
npm run test:i18n
npm run test:excel
npm run test:load -- --self-test
npm run test
npm run test:release
npm run test:coverage
npm run test:secrets
node --test scripts/publish-release-safe.selftest.mjs
```

`test` menjalankan unit/integration; release-only test diaktifkan eksplisit dengan `test:release` atau `TENRUSL_RELEASE_TEST=1`. Browser terpisah. Ambang V8 native di [vitest.config.ts](../vitest.config.ts) berlaku agregat `src/core/**/*.ts`: lines 90%, branches 90%, statements 70%, functions 55%. Jangan menurunkan ambang atau menyembunyikan berkas. Cakupan diukur, bukan disimpulkan dari jumlah assertion. Runner kompatibilitas Node lokal bukan hasil native Vitest.

<a name="browser-and-accessibility"></a>

## 🖥️ Browser dan aksesibilitas

```bash
python -m pip install playwright==1.57.0
python -m playwright install chromium firefox webkit
npm run test:browser
```

CI Linux menginstal browser dengan `--with-deps`. Atur `TENRUSL_BROWSER_PYTHON` bila perlu. Matriks: 28 rute × 3 bahasa × 4 skema light/dark/system × 8 lebar (320/375/390/430/768/820/1280/1440) × 3 engine = 8.064 skenario layout, 84 screenshot sampel. Uji fokus, keyboard, Escape, RTL, overflow, navigasi, header GitHub, error/cancel, optgroup Bogor, status respons, unduhan dan 404 nyata. Tiap engine juga menguji 25 kombinasi cakupan/level Excel (19 workbook tidak kosong dan 6 kombinasi kosong untuk cakupan kandidat terpilih), dengan kesetaraan ZIP/XML/CSV independen, metadata, pembatalan, rilis usang dan fallback. Ini skenario terkonfigurasi, bukan hasil lulus. Inspeksi screenshot dan zoom 200% secara manual. Bukan sertifikasi WCAG. `TENRUSL_BROWSER_ARTIFACTS` default `.staging/browser`; `TENRUSL_VISUAL_BASELINE_DIR` opsional membandingkan PNG yang ditinjau independen (perlu Pillow). Browser hilang/kebijakan memblokir berarti BLOCKED atau FAIL, tidak dilewati demi status hijau. Jangan otomatis menerima baseline visual.

## ⚡ Benchmark dan verifikasi native

Jalankan pada server lokal terkendali dengan kandidat tervalidasi. Pilih profil beban dalam batas rate limit; 429 menghentikan fase, bukan alasan menonaktifkan proteksi produksi.

```bash
npm run test:load -- --origin http://127.0.0.1:3000 --version "$TENRUSL_DATA_VERSION" --requests 8 --concurrency 2 --downloads --report .staging/load.json
npm run verify:native -- --node --docker --bun --deno --version "$TENRUSL_DATA_VERSION"
```

Ukur p50/p95/p99, error, throughput, cold/warm, concurrency dan SHA-256 unduhan penuh. RSS proses benchmark adalah memori client, bukan puncak server; kumpulkan CPU/RSS server dan metrik penyedia secara terpisah. Staging jarak jauh berizin memakai `--authorize-load` dan origin eksplisit; jangan uji beban pihak ketiga. `verify:native` mendukung `--load-origin` dengan `--authorize-load` untuk profil HTTPS berbatas serta `--ci-run` dan `--ci-commit` untuk run hosted selesai pada checkout bersih persis. Bukti lokal bukan SLO produksi.

## 📦 Packaging sumber dan penerimaan

```bash
npm run check:secrets
npm run check:dependencies
npm run check:filesize -- --version "$TENRUSL_DATA_VERSION"
npm run package:source
npm run check:deployment -- --live-origin http://127.0.0.1:3000
npm run quality-gate -- --ci-candidate --native-docker --native-runtimes
```

ZIP sumber memakai daftar izin bersama yang eksak dan memindai byte hasil ekstraksi. Jalankan gerbang tanpa `.env` lokal di tree sumber; ekspor nilai. `public/`, `dist/`, `src/core/frontend-inventory.ts`, coverage dan staging hasil build tidak boleh dilacak; sumber asing dan symlink ditolak. Arsipkan laporan audit lama di luar checkout aktif. Simpan `data/` kanonis dan `frontend/` di Git. `.gitignore` tidak menghapus file yang sudah dilacak. Lihat [pembersihan README](../README.md#struktur-dan-kebijakan-repository).

Validasi deployment juga memeriksa artefak platform dan origin; staging/kredensial yang kurang dapat memblokir. `quality-gate` exit 0 PASS, 1 FAIL, 2 BLOCKED. Mode kandidat hanya mengecualikan penghalang khusus rilis yang tercantum dari perhitungan exit; BLOCKED wajib dan semua FAIL tetap gagal. Gerbang penuh tanpa flag kandidat mempertahankan syarat referensi resmi, native, live dan hosted. [Alur CI](../.github/workflows/ci.yml) membangun kandidat privat dan mengumpulkan bukti; verifikasi edge adalah job manual terlindungi terpisah, tanpa deployment. Tinjau detail laporan, bukan exit code saja.

## 📄 Bukti penerimaan dan kontribusi

Gunakan `PASS` hanya untuk pemeriksaan yang benar-benar berhasil, `FAIL` untuk cacat, `BLOCKED` untuk prasyarat/bukti kurang. Regresi lokal sebelumnya memakai harness kompatibilitas Node 22, bukan native Node 24/Vitest; browser, cakupan, CI hosted, penyedia, data resmi dan persetujuan masih belum selesai. Simpan log yang dapat direproduksi dengan commit, versi, pin, versi tool dan profil berizin. Jangan masukkan kredensial/bukti sumber privat ke laporan. Kirim perubahan fokus, path persis, test, catatan migrasi/rollback, dan perbarui Markdown serta portal bila kontrak berubah. Perbarui [CHANGELOG](../CHANGELOG.md) bagian Unreleased (belum dirilis) sampai publikasi disetujui independen.

### Identitas bukti

Setelah patch data kumulatif gunakan versi pengembangan immutable baru (`v1.0.1-canonical.5`); jangan ganti `.4`. Checksum kandidat lokal hanya untuk pengujian. Gerbang mutu menulis skema 2 `.staging/ci-evidence/gate-results.json` dengan versi, checksum, commit jika tersedia, sumber bersih, CI run ID/attempt, toolchain, mode, hasil per gerbang, exit code dan SHA-256 artefak. `test:excel`, regresi fault load dan laporan lengkap wajib; bukti hilang, skipped atau usang tidak boleh PASS. Regresi Vitest dan ambang V8 dijalankan terpisah. Job kandidat hosted memeriksa identitas laporan terhadap commit GitHub, versi dan checksum saat ini, serta seluruh gerbang native wajib lulus sebelum menerima laporan. Exit 0 kandidat bukan persetujuan publikasi independen. Kegagalan browser atau runtime hilang tetap penghalang. Smoke Docker loopback sementara memakai anggaran 200 unit dengan limiter aktif (enam HEAD/GET saja 120 unit); default produksi 100. Staging nyata harus mematuhi kuota ingress.

## 🛠️ Memulihkan kandidat lokal bersih dan inventaris Git

Pada checkout baru, `public/data/` sengaja tidak tersedia. Jalankan `npm run data:prepare-candidate` sebelum `npm run data:validate-shards`; persiapan juga prasyarat `npm run test:release`. Perintah hanya menghasilkan kandidat lokal default saat ini jika belum ada, atau memvalidasi snapshot immutable yang tersedia terhadap sumber kanonis. Artefak terpin eksternal hilang harus dipulihkan byte identik; versi lama tidak boleh dibangun ulang dengan data baru. Checksum kandidat bukan persetujuan produksi. `quality-gate -- --ci-candidate` lokal eksplisit dapat menyiapkan kandidat dan memakai digest internal jika tidak ada pin eksternal/origin jarak jauh. Gerbang rilis penuh dan jarak jauh tetap membutuhkan input ditinjau independen.

Untuk temuan `tracked-file-missing`, tinjau `git status --short`, `git ls-files --deleted` dan `git diff --name-status --diff-filter=D`. Pulihkan penghapusan tak disengaja atau stage perubahan yang disengaja setelah review. Keluarkan output build dari indeks Git (bukan direktori kerja) dengan `git rm -r --cached --ignore-unmatch -- public dist src/core/frontend-inventory.ts worker-configuration.d.ts`. Stage perubahan yang ditinjau saja, bukan environment privat. Scanner membedakan path terlacak hilang dari temuan lain; semuanya tetap gagal sampai diselesaikan.

Jalankan `npm run typecheck` dan `npm run lint` langsung untuk diagnostik compiler lengkap. `npm run test:coverage` mempertahankan laporan meski ambang gagal; periksa `coverage/coverage-final.json` dan laporan HTML, tambah assertion perilaku nyata untuk jalur belum tercakup. Ambang tidak berubah. Jika interpreter Python Windows tidak cocok, atur `TENRUSL_BROWSER_PYTHON` ke executable instalasi yang persis, instal `playwright==1.57.0` dengan `-m pip` pada executable itu, lalu `-m playwright install chromium firefox webkit` sebelum `npm run test:browser`. Browser/runtime hilang adalah BLOCKED. Instal/jalankan tool native sebelum mengaktifkan gerbangnya.

## 📦 Inventaris bukti dan alur rilis

| Berkas di `.staging/ci-evidence/` | Kegunaan |
|---|---|
| `gate-results.json` | Status gerbang, commit, identitas rilis, hash artefak dan keputusan |
| `excel.json`, `load-faults.json` | Bukti regresi Excel dan fault wajib |
| `vitest.json`, `performance.json`, `coverage/coverage-final.json` | Regresi native, performa dan cakupan V8 |
| `browser/matrix.json`, `browser/*.png` | Matriks browser, Excel dan screenshot sampel |
| `node-native.json`, `bun-native.json`, `deno-native.json`, `docker-native.json` | Verifikasi target native |
| `<target>-preview.json`, `edge-results.json` | Bukti penyedia/staging berizin terpisah jika dijalankan |

Tinjau identitas dan digest setiap artefak wajib terhadap commit Git dan pin aktual. CI memverifikasi laporan kandidat dan mengunggah `tenrusl-candidate-evidence`; laporan bukan persetujuan produksi. Jangan stage `.staging/` ke Git. Gerbang native dan eksternal harus berjalan pada toolchain serta target yang dimaksud.


## Pemulihan pengujian lokal di Windows

`npm run format` menggunakan formatter TypeScript yang sudah terpin untuk source JS/TS (tidak mencakup JSON data, Markdown, CSS, atau generated output). `npm run format:check` hanya memeriksa; tinjau perubahan dengan Git. `npm run test:excel` menggunakan reporter TAP eksplisit agar bukti tetap terbaca pada Node.js 24.

Siapkan kandidat lokal dengan `npm run data:prepare-candidate`, kemudian jalankan `npm run test:load` untuk benchmark server loopback sementara. Jika menggunakan `--origin`, jalankan server target terlebih dahulu; target HTTPS non-loopback memerlukan izin eksplisit.

Tiga skenario nasional tidak dijalankan pada suite standar: HTTP/performa kandidat, validasi shard, dan parity pencarian. `npm run test:release` menjalankan ketiganya. Pengujian nasional dijalankan secara serial agar tidak berebut I/O dengan validator shard. Pembacaan shard di dalam satu pencarian menggunakan jendela paling banyak empat shard, dengan batas total byte/record, verifikasi hash, schema dan deadline tetap berlaku. Kegagalan batas latensi benchmark tetap menghasilkan FAIL; pengukuran tahap berikutnya tetap berjalan selama tidak ada kegagalan HTTP, transport atau integritas. Batas request runtime, SLO default dan ambang coverage tetap sama.

Untuk browser pada Windows PowerShell, gunakan interpreter yang sama saat instalasi dan eksekusi:

Jika `py` tidak dikenali, periksa `python --version`. Jika Python 3.12 belum tersedia, instal dari [python.org](https://www.python.org/downloads/windows/) atau gunakan `winget install --id Python.Python.3.12 --exact`, lalu buka terminal baru. Gunakan virtual environment di luar source project agar tidak ikut paket source.

```powershell
python --version
python -m venv "$env:LOCALAPPDATA\TenRusl\browser-venv"
$env:TENRUSL_BROWSER_PYTHON = "$env:LOCALAPPDATA\TenRusl\browser-venv\Scripts\python.exe"
& $env:TENRUSL_BROWSER_PYTHON -m pip install playwright==1.57.0
& $env:TENRUSL_BROWSER_PYTHON -m playwright install chromium firefox webkit
npm run test:browser
```

`typecheck:all` memerlukan Deno dan Wrangler; `verify:native` memerlukan pilihan runtime, misalnya `npm run verify:native -- --node` dengan versi dan pin lokal yang telah divalidasi. Docker/Deno/Playwright yang belum terpasang tidak dinilai PASS. Dry-run penyedia tetap memerlukan pin yang ditinjau independen dan origin distribusi HTTPS; jangan gunakan digest kandidat untuk menyatakan persetujuan produksi.

Jika gerbang mutu gagal, lihat `.staging/ci-evidence/vitest.json`, `gate-results.json` dan laporan terkait pada mesin lokal. Jangan unggah laporan mentah sebelum memeriksa informasi sensitif.

Jika `check:dependencies` melaporkan BLOCKED, jalankan `npm audit --json --audit-level=low` untuk membedakan kegagalan registry, timeout atau metadata yang tidak lengkap. Instalasi sukses tidak menggantikan bukti advisory terbaru. Jangan menurunkan threshold atau mengubah lockfile hanya untuk melewati gate.

### Diagnostik regresi setelah formatter

Setelah `npm run format`, jalankan `npm run format:check`, `npm run test:i18n`, dan `npm run test:shards`. Pemeriksaan i18n memeriksa struktur sintaks JavaScript sehingga spasi dan perubahan kutip tidak dianggap sebagai perubahan kontrak. Fixture shard memiliki batas 60 detik per subprocess dan 300 detik per test; ini bukan perubahan deadline search atau SLO API. Timeout tetap merupakan kegagalan, bukan skip.

Jika inventaris paket npm masih berstatus BLOCKED, jalankan `npm pack --dry-run --json --ignore-scripts --loglevel=notice` dari root proyek. Laporan harus memuat tepat satu paket, identitas versi, daftar file, jumlah dan ukuran yang konsisten. Gerbang mutu mencatat ukuran stdout/stderr tanpa membocorkan output mentah. Jangan menganggap exit 0 tanpa laporan lengkap sebagai PASS.
