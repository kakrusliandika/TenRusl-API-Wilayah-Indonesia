# 🎨 Aset lokal

- `icons.svg`: geometri garis sederhana asli, didistribusikan menurut lisensi repository.
- `id.svg`, `en.svg`: geometri bendera nasional, digunakan sebagai simbol pilihan bahasa (bukan asosiasi eksklusif dengan bahasa).
- `ar.svg`: simbol bendera nasional Arab Saudi, dengan kontur vektor segel asli dikonversi dari TeX Live `pst-flags/Flags/pst-Saudi-flag-seal.tex` (ekspor Inkscape 1.1.2). Lihat [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Flag_of_Saudi_Arabia.svg) untuk konteks domain publik dan penggunaan bendera. Jangan mencerminkan atau memotong bendera. Konversi lokal belum diperiksa secara independen terhadap spesifikasi resmi. Sumber paket: https://ctan.org/pkg/pst-flags .

## 🗂️ Sumber dan proses pembangunan

Seluruh aset yang dipelihara berada di `frontend/assets/` dan `frontend/favicon.svg`. `npm run frontend:build` menyalin byte identik ke `public/`, membentuk manifest SHA-256 dan memvalidasi inventaris statis. Jangan mengedit berkas hasil build.

- `assets/logo.svg` dan `favicon.svg`: logo asli TenRusl berupa pin lokasi dan simpul hierarki, warna navy/merah/putih; lisensi MIT repository.
- `assets/icons.svg`: geometri garis asli lokal, viewBox 24 × 24 dan stroke currentColor eksplisit. SVG dekoratif menggunakan aria-hidden.
- `assets/flags/{id,en,ar}.svg`: byte asli tidak berubah; bandingkan SHA-256 sebelum dan sesudah migrasi.
- Validasi XML, ID simbol unik, referensi lokal dan rendering 16–32 px sebelum rilis. Tanpa script, font jarak jauh atau dependensi SVG eksternal.

## 🐙 Aset GitHub dan Excel

Simbol GitHub di `assets/icons.svg` dirujuk header bersama `shell.html`; tautan menuju repository proyek dengan nama aksesibel dan atribut tab baru yang aman. Ini adalah identitas merek, bukan dukungan resmi atau integrasi OAuth. `assets/js/excel.js` merupakan modul lokal yang dimuat saat diperlukan pada halaman Unduhan, tanpa mengambil script pihak ketiga. Pertahankan keduanya pada manifest/inventaris aset dan verifikasi byte, CSP, fokus keyboard serta RTL pada browser nyata. `npm run frontend:build` dan `npm run frontend:check` adalah gerbang sumber-ke-output; jangan edit salinan `public/`. Lihat [README](../README.md) dan [arsitektur](../docs/ARCHITECTURE.md).
