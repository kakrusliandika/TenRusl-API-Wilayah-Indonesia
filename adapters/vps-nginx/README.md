# ⚙️ VPS / Nginx — Runtime Node di balik ingress tepercaya

[README](../../README.md) · [Persiapan](../../docs/SETUP.md) · [Penerapan](../../docs/DEPLOYMENT.md) · [Keamanan](../../SECURITY.md)

Bangun dari sumber bersih menggunakan Node 24/npm 11–12, rilis immutable tervalidasi dan versi/pin yang disetujui. `npm run build` menghasilkan `dist/adapters/node/index.js` dan transport/core bersama; `npm start` menjalankannya dengan aset publik dan rilis di `public/data/<version>/`. Atur `NODE_ENV=production`, `HOST=127.0.0.1` (instalasi langsung di host), `PORT=3000`, `TENRUSL_DATA_VERSION` dan `TENRUSL_RELEASE_CHECKSUM_SHA256` eksplisit, rate limit aktif, serta CIDR proxy tepercaya untuk peer Nginx aktual. Gunakan supervisor proses/akun layanan khusus tanpa hak istimewa dan rilis read-only. Jaga lingkungan runtime privat di luar Git; restart secara graceful ketika versi berubah.

Untuk Compose, pasok versi/pin yang disetujui sebagai env build dan runtime; `docker compose --profile proxy up -d` menggunakan port host loopback, health check API dan peer Nginx tepercaya tetap `172.29.240.3/32`. Hentikan dengan `docker compose down`. Lihat [contoh Nginx](../../config/nginx.conf.example), yang ditujukan untuk Compose HTTP. Untuk instalasi VPS, ganti upstream `api:3000` dengan backend lokal, atur sertifikat TLS dan hostname aktual, redirect HTTPS tetap, dan percayai hanya alamat proxy sebenarnya. Batasi akses langsung backend. Uji `nginx -t` sebelum reload.

Contoh tersebut menimpa X-Forwarded-For/Proto, menghapus forwarding tidak tepercaya, menolak `/data/` mentah, menonaktifkan proxy caching/buffering serta membatasi permintaan dan koneksi umum/search/download/lookup. Atur ingress dan kebijakan log yang nyata; jangan mempercayai rantai forwarding sembarang atau semua IP. Verifikasi health, meta, 404, CSP, CORS, digest HEAD/GET dan unduhan lengkap pada staging berizin menggunakan `npm run check:deployment -- --live-origin "$TENRUSL_EDGE_ORIGIN"`. Bukti native/produksi wajib; sintaks bukan validasi deployment. Simpan image, versi, pin dan origin sebelumnya bersama-sama untuk rollback.

## 🧪 Verifikasi target

Setelah TLS dan ingress tepercaya dikonfigurasi, uji origin staging aktual yang telah diizinkan (bukan host publik sembarang):

```bash
npm run verify:native -- --node --docker --version "$TENRUSL_DATA_VERSION"
npm run check:deployment -- --version "$TENRUSL_DATA_VERSION" --live-origin "$TENRUSL_EDGE_ORIGIN"
npm run verify:native -- --version "$TENRUSL_DATA_VERSION" --preview-target vps --preview-origin "$TENRUSL_EDGE_ORIGIN" --authorize-preview
```

Gunakan HTTPS untuk Excel di browser selain localhost. Verifikasi byte CSV dan versi rilis yang sama melalui ingress; nonaktifkan transformasi yang merusak artefak, bukan pemeriksaan integritas. Kumpulkan bukti konfigurasi Nginx/ingress dan penyedia aktual. Lihat [Excel](../../README.md#download-excel).
