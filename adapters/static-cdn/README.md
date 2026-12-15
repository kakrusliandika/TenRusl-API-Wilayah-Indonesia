# 📦 CDN statis — Distribusi dataset immutable

[README](../../README.md) · [Penerapan](../../docs/DEPLOYMENT.md) · [Basis data](../../docs/DATABASE.md)

Panduan ini hanya untuk distribusi, bukan server API. Hanya byte snapshot immutable yang telah disetujui boleh dipublikasikan. Pasok `TENRUSL_DATA_VERSION` dan `TENRUSL_RELEASE_CHECKSUM_SHA256` yang disetujui independen di shell, serta pastikan snapshot lokal yang cocok telah divalidasi (atau aktifkan rebuild privat yang ditinjau). Dari root proyek:

```bash
npm run data:validate-shards -- --version "$TENRUSL_DATA_VERSION" --sha256 "$TENRUSL_RELEASE_CHECKSUM_SHA256"
node scripts/build-deployment.mjs origin
```

Output `.staging/distribution-origin/` berisi `data/<version>/...`. Publikasikan direktori tersebut hanya setelah persetujuan, dengan path dan byte SHA-256 identik, tanpa redirect atau transformasi. Sajikan JSON sebagai `application/json`, CSV sebagai `text/csv`, dan NDJSON sebagai `application/x-ndjson`. Objek berversi dapat menggunakan cache immutable; pemilihan versi berada di luar konten immutable. Konfigurasikan TLS, kuota trafik, bandwidth dan concurrency secara independen. Jangan membuka kode sumber, bukti referensi mentah, `.env` atau internal staging. Origin dapat memuat indeks runtime dan kontrol yang sengaja diperlukan oleh distribusi; tinjau provenance dan izin sebelum publikasi.

Struktur memuat `provinsi/index.json`, `kabupaten/<province-id>/index.json`, `kecamatan/<province-id>/<regency-id>/index.json`, `kelurahan/<province-id>/<regency-id>/<district-id>/index.json`, shard/catalog pencarian, meta/manifest/checksum, tree, `download/all.min.json`, `download/all.csv`, dan `download/all.ndjson`. Detail mencari daftar induk, bukan file per ID. Host aplikasi menolak `/data/`; konfigurasikan origin terpisah sebagai `TENRUSL_ASSET_ORIGIN` dan validasi dengan packaging deployment dan `check:deployment`. Hosting statis tidak mengimplementasikan struktur respons API, ranking, locale, kuota atau health. Pertahankan origin/rilis sebelumnya untuk rollback. Kecocokan checksum lokal bukan bukti penerimaan hosting.

## 🔍 Pemeriksaan distribusi

```bash
npm run check:deployment -- --version "$TENRUSL_DATA_VERSION"
```

Dengan `TENRUSL_ASSET_ORIGIN` dikonfigurasi, periksa hasil origin distribusi secara terpisah dari aplikasi. Artefak atau input penyedia yang kurang dapat membuat gerbang keseluruhan BLOCKED. Verifikasi byte, digest, MIME, TLS, bandwidth dan rollback secara independen. Excel dibuat oleh portal dari `/api/v1/download/csv`; CDN statis tidak menyediakan endpoint XLSX dinamis dan tidak boleh menyajikan bukti sumber privat. Lihat [Penerapan](../../docs/DEPLOYMENT.md).
