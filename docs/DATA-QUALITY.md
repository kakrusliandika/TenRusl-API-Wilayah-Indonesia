# 🧭 Kualitas data dan asal-usul resmi

[Basis data](DATABASE.md) · [API](API-REFERENCE.md) · [README](../README.md)

## 🗂️ Inventaris kanonis saat ini

Diukur dari sumber kumulatif melalui `scripts/generate-data-report.mjs` pada 13 Desember 2026. Validasi struktur: **PASS**; verifikasi resmi: **PENDING**. Ini snapshot repository, bukan pernyataan jumlah resmi nasional terkini.

| Tingkatan | Rekaman |
|---|---:|
| Provinsi | 38 |
| Kabupaten/kota | 514 |
| Kecamatan/distrik | 7.285 |
| Desa/kelurahan | 83.763 |
| Total | 91.600 |

Catatan baseline registry: jumlah desa referensi eksternal berbeda satu dan belum terselesaikan. `v1.0.1-canonical.5` adalah kandidat pengembangan, bukan publikasi resmi. Mencakup patch kumulatif BPS, luas dan RW sampai RW Batch 04; patch implementasi Phase 01–15 tidak mengubah rekaman kanonis.

## 📊 Cakupan atribut

| Tingkatan | Atribut | Total | Terisi | Array kosong | Null | Bukti terverifikasi |
|---|---|---:|---:|---:|---:|---:|
| provinsi | `kode_bps` | 38 | 38 | 0 | 0 | 0 |
| provinsi | `luas_wilayah_m2` | 38 | 38 | 0 | 0 | 0 |
| kabupaten | `kode_bps` | 514 | 514 | 0 | 0 | 0 |
| kabupaten | `luas_wilayah_m2` | 514 | 514 | 0 | 0 | 0 |
| kecamatan | `kode_bps` | 7,285 | 1,211 | 0 | 6,074 | 0 |
| kecamatan | `luas_wilayah_m2` | 7,285 | 1,755 | 0 | 5,530 | 0 |
| kecamatan | `ibu_kota` | 7,285 | 67 | 0 | 7,218 | 0 |
| kelurahan | `kode_bps` | 83,763 | 522 | 0 | 83,241 | 0 |
| kelurahan | `kode_pos` | 83,763 | 83,763 | 0 | 0 | 0 |
| kelurahan | `rukun_warga` | 83,763 | 429 | 0 | 83,334 | 0 |
| kelurahan | `rukun_tetangga` | 83,763 | 0 | 0 | 83,763 | 0 |
| kelurahan | `luas_wilayah_m2` | 83,763 | 906 | 0 | 82,857 | 0 |

Seluruh 91.600 atribut `logo` bernilai null. Terisi bukan berarti terverifikasi. Seluruh array kode pos desa kanonis terisi, tetapi belum memiliki bukti terverifikasi dalam laporan ini; lookup kode pos terpin dapat mengembalikan nol kecocokan. Cakupan RW dan RT bersarang bergantung pada bukti, bukan jumlah penduduk. `null` berarti tidak diketahui/tidak tersedia kecuali bukti menyatakan tidak berlaku; `[]` berarti koleksi teramati kosong hanya jika cakupannya diketahui. `verified`, `unverified`, `not_available` dan `not_applicable` berbeda. Review registry membuktikan integritas bukti, bukan autentikasi independen bahwa pemerintah menerbitkannya.

## 📄 Kebijakan sumber

| Bidang | Rujukan rekonsiliasi (bukan klaim review selesai) |
|---|---|
| Hierarki administratif | [Kemendagri JDIH](https://jdih.kemendagri.go.id/), [JDIH BPK](https://peraturan.bpk.go.id/) |
| Kode statistik | [BPS](https://www.bps.go.id/) |
| Pemetaan kode pos | [Pos Indonesia](https://kodepos.posindonesia.co.id/), [Satu Data](https://data.go.id/) |
| Satuan lokal | Portal resmi daerah terkait dan dokumen yang ditinjau |

Kumpulkan bukti asli, URL, revisi/tanggal efektif, cakupan, lisensi/izin, SHA-256 dan peninjau independen. Simpan bukti mentah secara privat; jangan ambil identitas rumah tangga/pribadi. Cocokkan berdasarkan kode resmi dan hierarki, bukan nama saja. Catat data hilang, tambahan, konflik atribut dan cakupan tidak tersedia secara terpisah. Jumlah sama bukan bukti kesetaraan rekaman; rekonsiliasi pemekaran dan migrasi identitas secara eksplisit. Jangan mengisi nilai tidak diketahui dengan inferensi.

<a name="reconciliation-and-enrichment"></a>

## 🧠 Rekonsiliasi dan pengayaan

```bash
npm run validate:canonical
npm run data:report
```

Laporan menghasilkan `report.json` dan `missing-records.json` di staging audit privat yang dicetak, merangkum atribut, provinsi, jenis dan cakupan sumber. Setelah manifest referensi ditinjau manusia, ganti variabel berikut dengan input nyata yang ditinjau:

```bash
npm run data:fetch-reference -- --manifest "$REFERENCE_MANIFEST" --sha256 "$REFERENCE_SHA256" --approve-provenance
npm run data:compare-reference -- --reference "$REFERENCE_STAGE" --sha256 "$REFERENCE_SHA256" --require-match
npm run data:enrich -- --reference "$REFERENCE_STAGE" --sha256 "$REFERENCE_SHA256"
```

`REFERENCE_STAGE` adalah stage penerimaan aktual yang dicetak. `--require-match` memerlukan cakupan nasional tanpa perbedaan teramati; kecocokan atribut teramati belum membuktikan semua atribut. Pengayaan default dry-run. Tinjau rencana, diff atribut minimal, bukti dan cadangan; terapkan hanya dengan `--apply --approve-plan` (SHA-256 rencana yang ditinjau) dan `--maintenance`. Pertahankan ID, jenis dan induk. Lihat [penerimaan](../scripts/fetch-official-reference.mjs), [perbandingan](../scripts/compare-official-data.mjs), [pengayaan](../scripts/enrich-canonical-data.mjs) untuk implementasi dan rollback. Tidak perlu overwrite massal.

## ⚙️ Kualitas data runtime

`GET /api/v1/meta` melaporkan metadata dataset aktif. `GET /api/v1/data-quality` dan `/api/v1/versions` membutuhkan artefak terpin yang didukung; 503 berarti tidak tersedia, bukan terverifikasi atau kosong. Portal menampilkan versi, provenance dan cakupan aktual, serta menolak respons campuran versi. Pin checksum runtime membuktikan byte terhadap input tepercaya, bukan persetujuan. Rekonsiliasi resmi lengkap dan otorisasi independen tetap menjadi penghalang rilis.

## 🛡️ Status review dan persetujuan artefak

`pending` tetap status canonical.5. `approved` hanya dihasilkan untuk perbandingan identitas administratif nasional yang ditinjau manusia, terikat versi, digest inventaris kanonis, bukti sumber dan digest laporan perbandingan. Runtime memvalidasi review terhadap artefak terpin. Status ini tidak menyertifikasi seluruh BPS, kode pos, luas, RW atau RT; masing-masing mempertahankan bukti per atribut. Jangan mengedit artefak immutable untuk mengubah status; buat versi baru, dapatkan pin yang ditinjau independen dan otorisasi publikasi.

Cakupan mempunyai dua dimensi independen: hitungan bentuk (`filled`, `null`, `empty_array`, `invalid` jika dilaporkan) dan status bukti (`verified`, `unverified`, `not_available`, `not_applicable`). Gunakan total atribut terkait sebagai penyebut. Jangan menjumlahkan dua dimensi. `not_available` bukan `not_applicable`. Pemeriksaan kandidat, kecocokan digest dan API berhasil bukan bukti kelengkapan resmi. Excel mempertahankan metadata rilis dan kode teks, tetapi merupakan workbook turunan, bukan sumber resmi atau artefak dengan persetujuan independen.

## ✅ Daftar periksa review versi data baru

1. Catat sumber resmi, tanggal efektif, cakupan, izin dan digest bukti aktual; rekonsiliasi identitas administratif dan induk.
2. Bandingkan referensi yang ditinjau dengan inventaris kanonis. Pisahkan konflik teramati, atribut tidak tersedia dan status tidak berlaku.
3. Terapkan pengayaan minimal yang ditinjau, pertahankan ID dan bukti rollback. Buat laporan cakupan dan validasi kanonis.
4. Bangun kandidat immutable baru jika byte yang tercakup rilis berubah. Verifikasi laporan perbandingan dan digest inventaris; persetujuan identitas bukan persetujuan cakupan kode pos, BPS atau RT/RW.
5. Dapatkan pin artefak dan izin publikasi independen; jalankan penerimaan native dan penyedia. Pertahankan canonical.5 tanpa perubahan.

Ketersediaan referensi dan otorisasi publikasi adalah prasyarat eksternal, bukan nilai yang dapat direkayasa generator atau ditetapkan lewat dokumentasi.
