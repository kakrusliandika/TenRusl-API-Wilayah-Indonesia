# Security Policy — TenRusl

[README](README.md) · [Architecture](docs/ARCHITECTURE.md) · [API reference](docs/API-REFERENCE.md) · [Setup](docs/SETUP.md)

## Reporting

Laporkan kerentanan secara privat melalui private vulnerability reporting pada repository [TenRusl-API-Wilayah-Indonesia](https://github.com/kakrusliandika/TenRusl-API-Wilayah-Indonesia), jika tersedia. Jika tidak tersedia, minta kanal privat kepada maintainer tanpa mempublikasikan detail eksploitasi. Sertakan versi aplikasi, versi dataset, adapter, langkah reproduksi minimal, dampak, dan mitigasi. Redaksi token, kredensial, alamat IP pengguna, dan data sensitif. Tidak ada SLA respons atau kontak email aktif yang telah diverifikasi.

## Supported releases and trust boundary

API publik read-only, Zero SQL, menggunakan canonical JSON schema 2 dan ID TenRusl berupa string 4/8/12/16 digit. URL API tetap v1 tetapi kontrak canonical berbeda dari schema lama; consumer wajib memigrasikan ID dan field. Snapshot historis `.1`/`.3` dan kandidat development `v1.0.1-canonical.5` bukan sertifikasi production. Tidak ada versi production supported yang disahkan oleh paket ini. Periksa `/api/v1/meta` untuk versi aktif. Hanya release immutable yang lolos seluruh quality gate dan smoke native dapat ditetapkan sebagai supported release. Jangan menimpa release yang telah dipublikasikan.

| Control | Kebijakan |
|---|---|
| Input | GET/HEAD/OPTIONS; bounded headers dan URL; no body; validasi ID dari validator canonical, reject query duplikat/unknown, validasi relasi parent-child. |
| Rate limit | Satu fixed-window budget berbobot per identitas transport per instance; deny saat quota atau kapasitas Map habis; 429 dan Retry-After. |
| Trusted proxy | Identitas dari peer transport atau metadata provider yang diverifikasi adapter. X-Forwarded-For hanya diproses dari peer dalam CIDR yang diizinkan; berjalan dari kanan ke kiri. Prefix /0 tidak dipercaya. |
| CORS | Origin allowlist atau wildcard tanpa credentials; preflight memeriksa metode dan header; CORS bukan autentikasi. |
| Storage | Allowlist, containment, symlink rejection pada local provider; HTTPS origin tetap yang dikonfigurasi operator, tanpa redirect arbitrer. |
| Integrity | Schema, parent relation, unique ID/kode, registry/provenance, manifest dan SHA-256 release diperiksa pipeline; data korup harus gagal tertutup. |
| HTTP | MIME dan ETag dipertahankan; no-store pada error/health/bypass; nosniff, frame protection, referrer/permissions policy; HSTS hanya pada transport HTTPS terverifikasi. |
| Browser | DOM textContent, bukan HTML dari API; CSP untuk aset lokal; hash untuk inline script yang diizinkan, tanpa unsafe-inline script atau event attributes; meta CSP mengunci style hash, runtime HTTP header melarang framing. |
| Resource | Bounded cache, search budget/deadline/concurrency, streaming dan cancellation; biaya download lebih tinggi daripada request biasa. |
| Errors | Respons error terstruktur; tidak memaparkan stack, internal path, atau credential. |

### Weighted rate limits

Jika diaktifkan, budget default 100 unit per 60 detik per client dengan maksimal 10.000 identitas aktif. GET/HEAD biasa dan OPTIONS menggunakan 1 unit, search GET/HEAD 5 unit (wide scan 10), lookup GET/HEAD 3 unit, download JSON/CSV/NDJSON GET/HEAD 20 unit. Biaya maksimum dibatasi oleh konfigurasi budget agar konfigurasi kecil tetap dapat melayani satu request mahal per window. Search/download tidak memiliki budget tambahan yang dapat dipakai untuk melewati batas umum. Trailing slash dan query tidak mengubah klasifikasi. Identitas yang tidak diketahui berbagi bucket `unknown`. IPv4-mapped IPv6 dinormalisasi. Quota yang masih aktif tidak di-evict; kapasitas penuh menolak identitas baru sampai window kedaluwarsa.

Mode production/edge mewajibkan rate limit aktif. Konfigurasi development dapat menonaktifkannya. Limiter ini bukan kuota global: setiap process/isolate memiliki Map sendiri, restart mereset state, fixed windows memungkinkan burst di batas window, dan traffic static/CDN dapat melewati router. Terapkan proteksi WAF/CDN dan concurrency/bandwidth budget untuk search/download di target deployment; batasi akses langsung ke origin. Lindungi endpoint health dari overload tanpa mengganggu monitor. Verifikasi aturan secara native; tidak ada jaminan DDoS absolut.

### Configuration and data integrity

- Gunakan `.env.example` sebagai template lokal; `.env` tidak boleh masuk repository, ZIP distribusi, container context atau public root. Secret aktual disimpan dalam secret manager atau environment privat. Rotasi secret yang terekspos; secret scanner heuristik bukan audit riwayat Git.
- `TENRUSL_TRUSTED_PROXY_CIDRS` kosong secara default. Daftarkan hanya subnet reverse proxy nyata yang dikendalikan dan pastikan proxy menimpa atau menambahkan forwarding header dengan benar. Jangan mempercayai jaringan publik. Provider-specific client identity hanya valid di lingkungan provider yang sesuai.
- Gunakan release terverifikasi dan storage read-only; checksum bukan tanda tangan digital atau bukti akurasi pemerintah. Production/edge wajib menerima `TENRUSL_RELEASE_CHECKSUM_SHA256` dari jalur review independen; katalog dan payload yang diganti bersama tetap harus gagal terhadap pin tersebut. Audit sumber, metadata dan perubahan ID tetap terpisah. Dataset tidak boleh dapat ditulis oleh pengguna tidak tepercaya. Host distribusi besar ditentukan operator, bukan input pengguna.
- Setelah perubahan kontrak/i18n/HTML, jalankan `npm run frontend:sync` lalu `npm run frontend:check`. Hash CSP HTTP untuk adapter static harus mengikuti HTML yang sama. Jangan menghapus CSP atau mengizinkan inline script untuk mengatasi hash lama; sinkronisasi melalui build deployment yang menggunakan HTML aktual.

## Release security gate

1. Jalankan Node 24 dan npm 11–12; `npm ci --include=dev --strict-peer-deps --engine-strict --strict-allow-scripts --legacy-peer-deps=false --force=false` tanpa bypass, exact lock pins, lalu audit dependency terbaru (`npm audit` dan `npm audit --omit=dev`). Review advisory, remediation dan residual risk; quality gate yang berlaku menolak advisory pada seluruh severity; jangan menurunkan ambang untuk meloloskan release.
2. `npm run check:secrets`, `npm run validate:canonical`, `npm run data:validate-shards`, `npm run check:filesize`, dan `npm run frontend:check` wajib berhasil.
3. Jalankan typecheck/lint, unit dan integration canonical, regression browser, negative HTTP dan load test; cakup XSS, spoofing, CORS, traversal/symlink, 429, timeout/cancel, malformed inputs, ETag dan CSP.
4. Jalankan `npm run check:deployment` dan `npm run quality-gate` setelah seluruh fase terkait tersedia. Exit 0 = PASS, 1 = FAIL, 2 = BLOCKED. Cloudflare dry-run dan native deployment smoke, Docker dan origin distribusi perlu bukti independen. Jangan menyatakan PASS untuk gate yang tidak dijalankan.

## Runtime threat model & release status

Public read-only dataset: tidak ada autentikasi akun, mutasi wilayah, atau data privat yang dijanjikan. Keamanan berfokus pada integritas snapshot, validasi input, trust boundary origin, dan resource exhaustion. Rate limit per instance bukan kuota global; application host menolak `/data/` dan routing snapshot. Dedicated origin/CDN harus memiliki aturan quota/abuse tersendiri. Unduhan memeriksa digest lengkap sebelum respons dan blok 256 KiB saat transfer; consumer harus menolak stream terputus atau digest tidak cocok. Readiness bersifat sampled, bukan deep integrity. Lakukan validasi offline berkala dengan pin yang disetujui.

Refactoring kategori 01–15 adalah remediation candidate, bukan release resmi. Native Node 24/npm clean install, Vitest coverage, Chromium/Firefox/WebKit, hosted CI, provider deployment, data resmi dan production stress/ingress evidence belum disahkan. Jangan mengklaim bebas kerentanan dari hasil scan atau unit test. Laporan historis tetap tidak diubah.

## Portal and final acceptance

The public HTML portal uses exact static paths and local external assets. API and HTML 404 remain distinct. Do not expose raw data paths, candidate manifests, `.staging`, `.env`, private evidence or provider credentials. Never weaken CSP with `unsafe-inline`, wildcard scripts, or remote dependencies for convenience. Limit expensive query/download concurrency and enforce trusted ingress at the actual provider. A verified checksum proves bytes, not official truth or authorization.


## Operational evidence and incident response

If corruption or compromise is suspected, isolate the affected origin/instance, stop promotion, preserve evidence privately, and compare exact catalog and object bytes against the approved pin. Restore the previously reviewed matching app/version/pin/origin; revoke exposed credentials and review logs. Do not change checksum or weaken CSP to recover service. Reject partial downloads even if the HTTP status was 200. Do not conflate 429 quota with 503 concurrency/unavailable. Health is not full verification. Run the full [development gates](docs/DEVELOPMENT.md) and [deployment verification](docs/DEPLOYMENT.md) before restoring traffic. Never claim global rate limiting from instance counters or official data approval from a checksum. No bug bounty, SLA or independently certified security guarantee is asserted.
