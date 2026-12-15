# ☁️ TenRusl — Penerapan Fly.io

[README](../../README.md) · [Penerapan](../../docs/DEPLOYMENT.md) · [Keamanan](../../SECURITY.md)

## 📋 Kontrak penerapan

[fly.toml](../../fly.toml) memilih Dockerfile, port internal 3000, pemeriksaan kesehatan, strategi rolling dan memori awal 512 MiB. Tinjau nama aplikasi, region, auto-stop dan alokasi sumber daya; nilai ini adalah default konfigurasi, bukan kapasitas terukur. Gunakan aplikasi staging berizin. Pasok argumen build melalui mekanisme build image dan variabel runtime melalui pengaturan penyedia; secret runtime saja tidak memenuhi kebutuhan build.

## ⚙️ Input build dan runtime

Atur `TENRUSL_DATA_VERSION` dan `TENRUSL_RELEASE_CHECKSUM_SHA256` ke versi serta checksum yang disetujui independen, pada argumen build Docker dan lingkungan runtime. Gunakan `NODE_ENV=production`, `TENRUSL_RATE_LIMIT_ENABLED=true`, serta port runtime aktual (default container 3000). Jangan gunakan opt-in checksum lokal. Simpan kredensial di secret manager penyedia, bukan argumen build atau repository. Pin adalah digest, bukan kredensial. Jika penyedia tidak dapat menyuntikkan argumen build, bangun image di CI berizin dan gunakan artefak image yang diverifikasi independen apabila didukung; jangan melemahkan validasi Dockerfile. Tinjau paket, batas sumber daya dan antarmuka deployment aktual sebelum penyediaan layanan.

## 🛡️ Penerimaan staging dan pemulihan

[Dockerfile](../../Dockerfile) membangun ulang dari sumber dan memvalidasi byte snapshot immutable; image runtime tidak membutuhkan origin data jarak jauh untuk snapshot lokalnya. `/api/v1/health` harus mengembalikan HTTP 200; periksa versi pada `/api/v1/meta`, rute statis, JSON 404, header dan digest unduhan. Health merupakan kesiapan berbasis sampel, bukan pemeriksaan integritas penuh. Konfigurasikan TLS, ingress tepercaya, proteksi trafik dan sumber daya; rate limit per instance bukan batas global. Jalankan verifikasi native Docker dan staging berizin menurut [Pengembangan](../../docs/DEVELOPMENT.md) serta [Penerapan](../../docs/DEPLOYMENT.md). Tidak ada klaim deployment live atau penerimaan native penyedia. Rollback ke image/versi/pin sebelumnya yang telah disetujui, tanpa mengedit byte snapshot.

## 🚀 Penerimaan yang dapat diulang

Jalankan dari root proyek setelah memasok versi dan pin yang disetujui serta menyediakan layanan staging berizin dengan image yang cocok. Atur `TENRUSL_EDGE_ORIGIN` ke URL HTTPS aktual layanan tersebut.

```bash
npm run verify:native -- --docker --version "$TENRUSL_DATA_VERSION"
npm run check:deployment -- --version "$TENRUSL_DATA_VERSION" --live-origin "$TENRUSL_EDGE_ORIGIN"
npm run verify:native -- --version "$TENRUSL_DATA_VERSION" --preview-target fly --preview-origin "$TENRUSL_EDGE_ORIGIN" --authorize-preview
```

Simpan identitas build/image penyedia dan laporan staging secara independen. Uji Excel di `/downloads/` melalui HTTPS, termasuk wilayah kecil dan pembatalan. Workbook dibuat di browser dari CSV terverifikasi yang sama, bukan endpoint khusus penyedia. Tinjau seluruh gerbang wajib dan persetujuan resmi independen sebelum promosi produksi. Lihat [Excel](../../README.md#download-excel) dan [bukti CI](../../docs/DEVELOPMENT.md).
