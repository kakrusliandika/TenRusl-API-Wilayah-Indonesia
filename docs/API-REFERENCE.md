# 📡 Referensi API — TenRusl v1 / skema 2

[README](../README.md) · [Arsitektur](ARCHITECTURE.md) · [Persiapan](SETUP.md)

URL dasar lokal: `http://127.0.0.1:3000/api/v1`. Aplikasi `1.0.1`, dataset lama `v1.0.1-canonical.1`; kandidat lokal saat ini `v1.0.1-canonical.5` (belum disetujui). Ini kontrak kanonis, bukan klaim deployment publik.

## 📋 Endpoint stabil (23 pola termasuk alias)

| No | Path GET relatif terhadap `/api/v1` | Kueri wajib |
|---:|---|---|
| 1 | `/` (juga akhiran kosong) | — |
| 2 | `/meta` | — |
| 3 | `/health` | — |
| 4 | `/provinsi` | — |
| 5 | `/provinsi/:id` | — |
| 6 | `/kabupaten` | `provinsi_id` |
| 7 | `/kabupaten/:id` | — |
| 8 | `/kecamatan` | `provinsi_id`, `kabupaten_id` |
| 9 | `/kecamatan/:id` | — |
| 10 | `/kelurahan` | `provinsi_id`, `kabupaten_id`, `kecamatan_id` |
| 11 | `/kelurahan/:id` | — |
| 12 | `/search` | `q` |
| 13 | `/download/json` | — |
| 14 | `/download/csv` | — |
| 15 | `/download/ndjson` | — |
| 16 | `/provinces` | — |
| 17 | `/provinces/:id` | — |
| 18 | `/regencies` | `province_id` atau `provinsi_id` |
| 19 | `/regencies/:id` | — |
| 20 | `/districts` | `province_id`, `regency_id` (atau padanan kanonis) |
| 21 | `/districts/:id` | — |
| 22 | `/villages` | `province_id`, `regency_id`, `district_id` (atau padanan kanonis) |
| 23 | `/villages/:id` | — |

HEAD tidak memiliki isi. OPTIONS menangani CORS. Metode tidak didukung mengembalikan 405. Root API dan `/meta` mengembalikan metadata. Frontend `/` adalah HTML, bukan endpoint API.

## 🆔 ID dan parameter

Semua ID berupa **string**, bukan angka. Provinsi `62pp` (4 digit), kabupaten/kota `62pp1xxx` (8), kecamatan `62pp1xxx2xxx` (12), desa `62pp1xxx2xxx3xxx` (16). Segmen `xxx` tidak boleh `000`; keberadaan diperiksa independen. Jangan mengubah `kode_kemendagri` atau `kode_bps` menjadi ID internal dengan menghapus titik. Contoh rantai `6201` → `62011001` → `620110012001` → `6201100120013001`. Detail menerima filter induk opsional yang cocok; daftar memerlukan seluruh induk pada hierarkinya.

Opsi umum: `lang=id|en|ar` (alias `language`), `cache=false|0` untuk bypass (`no-cache` flag lama). Bahasa default ID untuk rute Indonesia, EN untuk alias Inggris kecuali dipilih eksplisit; `Accept-Language` dapat memengaruhi pilihan. `province_id`, `regency_id`, `district_id` adalah alias `provinsi_id`, `kabupaten_id`, `kecamatan_id`. Mengirim kedua alias atau parameter duplikat/tak dikenal ditolak. Kunci kueri dan format ID ketat.

Search menerima `q`, `level=all|provinsi|kabupaten|kecamatan|kelurahan` (alias level Inggris diterima), `limit` bilangan bulat positif hingga maksimum konfigurasi (default 50), filter induk opsional yang cocok. `q` tidak boleh kosong dan dibatasi panjangnya (default 100). Pencarian meliputi nama resmi, alias, ID, kode resmi dan kode pos. Daftar tidak memiliki pagination; batas search bukan pagination. `total` menghitung item yang dikembalikan; `meta.matched_total` melaporkan jumlah kecocokan pencarian selesai. Kueri pendek tetap didukung, tetapi tanpa scope dan token minimal tiga karakter dapat memicu pencarian luas. Gunakan `provinsi_id`, `kabupaten_id` atau `kecamatan_id` bila mungkin. Batas pencarian default 64 MiB, 150.000 baris dan 8 detik; jika habis, permintaan gagal, bukan hasil sukses parsial. Nama dapat berulang; gunakan ID dan konteks induk.

```powershell
$base = 'http://127.0.0.1:3000/api/v1'
curl.exe -i "$base/provinsi/6201?lang=en"
curl.exe -i "$base/regencies?province_id=6201"
curl.exe -i "$base/kecamatan?provinsi_id=6201&kabupaten_id=62011001"
curl.exe -i "$base/kelurahan/6201100120013001"
curl.exe -i "$base/search?q=Aceh&limit=10"
```

## 📄 Kontrak JSON

Sukses: `success: true`, `meta` (`app`, `prefix`, `version`, `data_version`, `endpoint`, `language`, `cache`, `source`), `total`, `data`. Data daftar/search berupa array; detail/meta/health berupa objek. `total` sama dengan panjang array atau satu untuk objek. `cache` adalah `HIT`, `MISS` atau `BYPASS`. `data` pada detail merupakan rekaman kanonis. Metadata dapat memuat atribut presentasi terlokalisasi. Nama resmi tidak berubah.

| Atribut | Tipe / berlaku untuk |
|---|---|
| `id`, `nama`, `kode_lokal`, `kode_kemendagri`, `provinsi_id` | string, semua tingkatan |
| `nama_singkat_lain` | array string, semua |
| `level` | string level kanonis, semua |
| `kode_bps` | string atau null, semua |
| `luas_wilayah_m2` | number atau null, semua |
| `ibu_kota`, `logo`, `dasar_hukum` | string atau null, semua |
| `tahun_berdiri`, `tahun_resmi` | number atau null, semua |
| `jenis` | string enum, hanya kabupaten/kecamatan/kelurahan |
| `kabupaten_id` | string, kabupaten dan turunannya |
| `kecamatan_id` | string, kecamatan dan turunannya |
| `kelurahan_id` | string, hanya kelurahan |
| `kode_pos` | array string atau null, hanya kelurahan |
| `rukun_warga` | array satuan lokal bertipe dan bersarang atau null, hanya kelurahan; lihat [Basis data](DATABASE.md) |

`null` berarti tidak diketahui/tidak tersedia kecuali dibuktikan tidak berlaku; `[]` koleksi kosong, bukan otomatis terverifikasi. Jangan membuat metadata yang tidak diketahui. Jumlah atribut rekaman: 14/16/17/20. Jenis kabupaten: `kabupaten`, `kota`, `kabupaten_administrasi`, `kota_administrasi`. Kecamatan: `kecamatan`, `distrik`, `kapanewon`, `kemantren`. Kelurahan: `desa`, `kelurahan`, `kalurahan`, `kampung`, `kampung_adat`, `gampong`, `nagari`, `pekon`, `nagori`, `kute`, `lembang`, `kepenghuluan`, `dusun`, `tiyuh`, `kampong`.

Atribut hasil search: `id`, `kode_kemendagri`, `kode_bps`, `nama`, `nama_singkat_lain`, `level`, `score`, `path` (kode resmi), `apiPath` (URL detail), `highlight` (teks biasa), `jenis` dan ID induk jika berlaku. Perlakukan highlight sebagai teks, bukan HTML.

Rekaman kanonis aktual dari `data/provinsi.json` (payload `data` detail):

```json
{
  "id": "6201",
  "nama": "Aceh",
  "nama_singkat_lain": [
    "Nanggroe Aceh Darussalam",
    "NAD",
    "Daerah Istimewa Aceh"
  ],
  "level": "provinsi",
  "kode_lokal": "01",
  "kode_kemendagri": "11",
  "kode_bps": "11",
  "provinsi_id": "6201",
  "luas_wilayah_m2": 56835020000,
  "ibu_kota": "Banda Aceh",
  "logo": null,
  "tahun_berdiri": 1956,
  "tahun_resmi": 1956,
  "dasar_hukum": "UU Nomor 24 Tahun 1956"
}
```

<a name="errors-caching-and-downloads"></a>

## 🔒 Kesalahan, cache dan unduhan

Struktur error `success: false`, `error.code`, `error.message` (dapat tidak tersedia pada kesalahan transport), detail validasi opsional. HTTP 400 input tidak sah, 403 preflight ditolak, 404 rute/rekaman tidak ditemukan, 405 metode, 413 payload, 429 kuota (`Retry-After`), 500 internal, 503 tidak tersedia. Health degraded sengaja memberi HTTP 503 dengan `success: true` dan `data.status: degraded`; selalu periksa status HTTP. Healthy 200. Preflight OPTIONS global dapat merespons 204 bahkan untuk rute API tak dikenal; bukan bukti keberadaan rute. GET bersyarat 304 dan HEAD tanpa isi. `If-None-Match` dengan ETag mendukung revalidasi; `Cache-Control: no-cache` memicu pembacaan aplikasi baru, bypass/no-store menonaktifkan cache. Unduhan terverifikasi sukses memberikan SHA-256 `Content-Digest` dan `Repr-Digest` berbentuk `sha-256=:<base64>:` serta `Cache-Control` berisi `no-transform`. Pada unduhan terpin yang dapat di-cache, ETag lemah diturunkan dari digest objek yang disetujui; bypass eksplisit atau development tanpa pin menghapusnya. HEAD/304 menghilangkan Content-Digest tetapi mempertahankan digest representasi. ETag bukan tanda tangan kriptografis. Kuota default produksi berbobot 100 unit/menit per instance; search 5 (search luas tanpa scope 10, kecuali scope level provinsi), lookup 3, download 20, lainnya 1. Lihat [keamanan](../SECURITY.md).

Unduhan adalah lampiran streaming, bukan struktur respons API. JSON = objek array level; NDJSON = satu objek kanonis per baris; CSV = gabungan atribut kanonis, array dikodekan JSON. Verifikasi SHA-256 terhadap checksum rilis terpin dan pertahankan kolom ID/kode/kode pos sebagai teks. Batalkan unduhan panjang jika tidak diperlukan. GET diperiksa penuh sebelum respons dibentuk, lalu diverifikasi per blok saat transfer. Pada rilis terpin, HEAD memeriksa berkas kontrol, digest terikat inventaris dan keberadaan objek; tidak membaca ulang payload. HEAD development tanpa pin tetap menjalankan preflight penuh. HEAD bukan bukti integritas payload saat ini; verifikasi byte GET secara independen. Mutasi storage setelahnya dapat menghentikan stream; buang hasil parsial. Health merupakan kesiapan berbasis sampel, bukan bukti setiap byte unduhan utuh. Host aplikasi menolak `/data/` dan `/distribution-routing.json` (404); distribusi mentah memakai origin HTTPS immutable terpisah. Tidak ada pemilihan origin sembarang melalui kueri.

## 🔄 Migrasi

ID lama 2/4/6/10 dan atribut `kode`, `kode_tanpa_titik`, `nama_normal`, `pos_code` bukan kontrak kanonis. Gunakan `kode_kemendagri`, `kode_bps`, `kode_lokal`, `nama_singkat_lain`, `kode_pos`. Petakan lewat kode resmi dan registry yang ditinjau; jangan menambah prefix atau padding ID lama secara membabi buta. Perbarui client, tipe, fixture dan referensi tersimpan sebelum beralih. Simpan versi immutable lama untuk rollback dengan aplikasi lama yang cocok; tidak ada klaim kompatibilitas API lama.

## 🔍 Ekstensi lookup dan ketersediaan rilis

Kontrak mesin: [OpenAPI 3.1](openapi.yaml). `public/assets/openapi.json` dihasilkan darinya untuk portal; `/api/v1/openapi.json` mengembalikan artefak rilis terpin, bukan spesifikasi baru yang belum ditinjau. Rilis lama dapat mengembalikan 503 untuk ekstensi; jangan tafsirkan sebagai wilayah tidak ada.

| Path GET | Parameter | Arti |
|---|---|---|
| `/kode-pos` | `kode_pos` (lima digit ASCII) | Hanya bukti atribut 1:N yang ditinjau; kecocokan kosong bukan bukti ketidakadaan nasional |
| `/lookup` | `kode_kemendagri` (format kanonis bertitik) | Identitas kanonis; `unverified` untuk rilis pending, `verified` hanya pada rilis terpin dengan review manusia sah terikat versi atas identitas administratif |
| `/rukun-warga` | `kelurahan_id` | Satuan lokal dan status cakupan; null tidak diketahui, [] koleksi teramati kosong |
| `/rukun-warga/:id` | ID string `<village-id>:rw:<nomor>` | Detail satuan lokal |
| `/rukun-tetangga` | `rw_id` | RT bersarang di bawah RW |
| `/rukun-tetangga/:id` | `<rw-id>:rt:<nomor>` | Detail satuan lokal |
| `/data-quality` | — | Cakupan dan provenance berversi |
| `/versions` | — | Hanya rilis terpin yang dikonfigurasi, bukan penemuan riwayat/staging |
| `/openapi.json` | — | Dokumen OpenAPI rilis (JSON mentah, bukan struktur sukses) |

Identitas administratif dengan review sah tidak otomatis memverifikasi atribut pengayaan (BPS, kode pos, satuan lokal). `/data-quality` dan `/meta` konsisten pada status verifikasi aktif; `official_review` hanya tersedia pada snapshot approved. Artefak lookup wajib yang hilang atau ekstensi tanpa pin adalah 503, bukan cakupan kosong. OpenAPI sumber menjelaskan kandidat pending; builder memproyeksikan skema approved hanya pada rilis baru yang ditinjau. Spesifikasi dan checksum candidate.5 terpin tidak berubah.

Excel (`.xlsx`) pada `/downloads/` adalah ekspor browser dari CSV rilis terverifikasi, dengan cakupan nasional/provinsi/kabupaten/kecamatan/desa. Tidak ada endpoint `/api/v1/download/xlsx`. Gunakan HTTPS atau localhost, siapkan transfer CSV nasional awal dan periksa rilis sebelum ekspor.

Contoh (ketersediaan bergantung pada versi aktif terpin; respons tidak direkayasa):

```bash
curl --fail-with-body 'http://127.0.0.1:3000/api/v1/lookup?kode_kemendagri=11&lang=ar'
curl --fail-with-body 'http://127.0.0.1:3000/api/v1/kode-pos?kode_pos=10110'
curl --fail-with-body 'http://127.0.0.1:3000/api/v1/rukun-warga?kelurahan_id=6201100120013001'
curl --fail-with-body 'http://127.0.0.1:3000/api/v1/data-quality'
curl --fail-with-body 'http://127.0.0.1:3000/api/v1/versions'
```

Input kurang/tidak valid: 400. Identitas valid tetapi tidak ditemukan: 404. Kuota habis: 429 dengan Retry-After; concurrency penuh: 503. Artefak rilis hilang/tidak terverifikasi: 503. Jangan retry 400; patuhi Retry-After dan backoff untuk 429/503. Teks error dapat ID, EN atau AR, tetapi kode dan nama wilayah resmi stabil. JSON `Content-Language` dan `Vary: Accept-Language` membedakan varian bahasa; unduhan mentah dan OpenAPI tidak diterjemahkan. Lihat [kualitas data](DATA-QUALITY.md) dan [keamanan](../SECURITY.md).

Contoh produksi harus diverifikasi terhadap origin staging aktual; fixture lokal bukan bukti staging tersedia.

## 🧩 Pembedaan identitas dan permintaan bersyarat

```bash
BASE=http://127.0.0.1:3000/api/v1
curl --fail-with-body "$BASE/kabupaten?provinsi_id=6213"
curl --fail-with-body "$BASE/kabupaten/62131001"
curl --fail-with-body "$BASE/kabupaten/62131019"
curl --fail-with-body "$BASE/search?q=Bogor&level=kabupaten&provinsi_id=6213&limit=10"
curl -I "$BASE/download/csv"
```

Kedua rekaman Bogor bernama kanonis `Bogor`; pertama `kabupaten`, kedua `kota`. Jangan gabungkan atau ubah nama kanonisnya. Dropdown memakai label sesuai jenis dan mempertahankan ID string. Varian administratif tetap pada endpoint sama.

Untuk GET bersyarat, salin ETag dari URL/bahasa yang sama dan kirim `If-None-Match` dengan nilai persis; representasi cacheable yang cocok mengembalikan 304 tanpa isi JSON. `Content-Digest` berlaku pada byte GET yang ditransfer; `Repr-Digest` juga ada pada HEAD. Jangan membaca digest langsung sebagai heksadesimal: header mengode SHA-256 dalam base64. Lihat [unduhan dan verifikasi](../README.md#download-dan-integritas). 23 pola stabil dan 9 ekstensi dijelaskan dalam [OpenAPI sumber](openapi.yaml); OpenAPI runtime mengikuti snapshot aktif terpin, bukan build lebih baru.

## 📊 Kontrak ekspor Excel (portal, bukan REST)

Ekspor browser adalah workbook turunan, bukan rute API tambahan. Di `/downloads/`, muat CSV terpin, pilih cakupan administratif terdalam dan level data (atau semua level), lalu unduh. Level tidak kosong menjadi worksheet; `Metadata` menyimpan versi, status resmi, SHA-256 sumber, cakupan dan level. Seluruh nilai berupa teks, termasuk isi yang menyerupai formula dan nol awal. Pilihan kosong tidak dapat diekspor. Perubahan rilis membatalkan snapshot yang dimuat; muat ulang sebelum mencoba lagi. SHA-256 memerlukan HTTPS/localhost; pembatalan pada checkpoint. Lihat [Excel README](../README.md#download-excel) dan [keamanan](../SECURITY.md). XLSX dan digest CSV yang cocok bukan bukti kelengkapan resmi.
