# API Reference — TenRusl API Wilayah Indonesia

Base URL: `http://localhost:3000/api/v1`

Semua response dalam format JSON. Method yang diizinkan: `GET`, `HEAD`, `OPTIONS`.

---

## Daftar Isi

- [Authentication](#authentication)
- [HTTP Methods](#http-methods)
- [Language Selection](#language-selection)
- [Response Headers](#response-headers)
- [ETag / Conditional Request](#etag--conditional-request)
- [Endpoints](#endpoints)
  - [Root](#root)
  - [Health](#health)
  - [Meta](#meta)
  - [Provinsi](#provinsi)
  - [Kabupaten / Regencies](#kabupaten--regencies)
  - [Kecamatan / Districts](#kecamatan--districts)
  - [Kelurahan / Villages](#kelurahan--villages)
  - [Search](#search)
  - [Download](#download)
- [Response Schemas](#response-schemas)
  - [Success Response](#success-response)
  - [Error Response](#error-response)
  - [Entity Schemas](#entity-schemas)
- [Error Codes](#error-codes)
- [Status Codes](#status-codes)

---

## Authentication

API ini tidak memerlukan authentication. Rate limiting aktif berdasarkan IP address.

## HTTP Methods

| Method | Status |
|--------|--------|
| `GET` | 200 OK |
| `HEAD` | 200 OK (tanpa body) |
| `OPTIONS` | 204 No Content (CORS preflight) |
| `POST`, `PUT`, `DELETE`, `PATCH` | 405 Method Not Allowed |

## Language Selection

Response field names dan messages bisa dalam Bahasa Indonesia atau English.

**Prioritas deteksi:**

1. Query parameter: `?language=en` atau `?lang=en`
2. Custom header: `X-TenRusl-Language: en`
3. `Accept-Language` header (deteksi substring `en`)
4. Default: `id` (Bahasa Indonesia)

Nilai yang valid: `id`, `en`.

**Nama endpoint per bahasa:**

| Level | Indonesia (`id`) | English (`en`) |
|-------|------------------|----------------|
| Provinsi | `/provinsi` | `/provinces` |
| Kabupaten | `/kabupaten` | `/regencies` |
| Kecamatan | `/kecamatan` | `/districts` |
| Kelurahan | `/kelurahan` | `/villages` |

## Response Headers

Semua response menyertakan header berikut:

| Header | Contoh | Keterangan |
|--------|--------|------------|
| `Content-Type` | `application/json` | Selalu JSON |
| `X-TenRusl-Version` | `1.0.1` | Versi API |
| `X-TenRusl-Data-Version` | `v1.0.1` | Versi data |
| `Access-Control-Allow-Origin` | `*` | CORS |
| `Access-Control-Allow-Methods` | `GET, HEAD, OPTIONS` | Allowed methods |
| `Access-Control-Allow-Headers` | `Content-Type, Authorization, ...` | Allowed headers |
| `Cache-Control` | `public, max-age=3600` | Cache directive |
| `ETag` | `"d41d8cd98f00b204e..."` | ETag untuk conditional request |

## ETag / Conditional Request

Semua endpoint data mendukung ETag. Kirim header `If-None-Match` dengan nilai ETag sebelumnya. Jika data tidak berubah, server mengembalikan `304 Not Modified` tanpa body.

```
GET /api/v1/provinsi
→ 200, ETag: "abc123", body: { ... }

GET /api/v1/provinsi
If-None-Match: "abc123"
→ 304, body kosong
```

---

## Endpoints

### Root

```
GET /api/v1/
```

Mengembalikan metadata aplikasi. Identik dengan [Meta](#meta).

---

### Health

```
GET /api/v1/health
```

Health check endpoint. Cache di-bypass (`no-cache`).

**Response:**

```json
{
  "success": true,
  "meta": {
    "app": "TenRusl API",
    "endpoint": "/api/v1/health",
    "language": "id",
    "cache": "BYPASS",
    "source": "health-check"
  },
  "total": 1,
  "data": {
    "status": "healthy",
    "version": "1.0.1",
    "timestamp": "2025-01-01T00:00:00.000Z",
    "checks": { ... }
  }
}
```

---

### Meta

```
GET /api/v1/meta
```

Mengembalikan metadata konfigurasi API.

---

### Provinsi

**List semua provinsi:**

```
GET /api/v1/provinsi
GET /api/v1/provinces          ← English
```

Tidak ada parameter wajib.

**Response data:** Array of [Provinsi](#provinsi-1).

---

**Detail provinsi:**

```
GET /api/v1/provinsi/{id}
GET /api/v1/provinces/{id}     ← English
```

| Parameter | Tipe | Keterangan |
|-----------|------|------------|
| `id` (path) | string | 2 digit, contoh: `31` |

**Response data:** Object [Provinsi](#provinsi-1).

---

### Kabupaten / Regencies

**List kabupaten per provinsi:**

```
GET /api/v1/kabupaten?provinsi_id={id}
GET /api/v1/regencies?provinsi_id={id}    ← English
```

| Parameter | Tipe | Required | Keterangan |
|-----------|------|----------|------------|
| `provinsi_id` (query) | string | ✅ | 2 digit provinsi ID |

**Response data:** Array of [Kabupaten](#kabupaten-1).

---

**Detail kabupaten:**

```
GET /api/v1/kabupaten/{id}
GET /api/v1/regencies/{id}               ← English
```

| Parameter | Tipe | Keterangan |
|-----------|------|------------|
| `id` (path) | string | 4 digit, contoh: `3171` |

**Response data:** Object [Kabupaten](#kabupaten-1).

---

### Kecamatan / Districts

**List kecamatan per kabupaten:**

```
GET /api/v1/kecamatan?provinsi_id={prov_id}&kabupaten_id={kab_id}
GET /api/v1/districts?provinsi_id={prov_id}&kabupaten_id={kab_id}   ← English
```

| Parameter | Tipe | Required | Keterangan |
|-----------|------|----------|------------|
| `provinsi_id` (query) | string | ✅ | 2 digit provinsi ID |
| `kabupaten_id` (query) | string | ✅ | 4 digit kabupaten ID |

**Response data:** Array of [Kecamatan](#kecamatan-1).

---

**Detail kecamatan:**

```
GET /api/v1/kecamatan/{id}
GET /api/v1/districts/{id}              ← English
```

| Parameter | Tipe | Keterangan |
|-----------|------|------------|
| `id` (path) | string | 6 digit, contoh: `317101` |

**Response data:** Object [Kecamatan](#kecamatan-1).

---

### Kelurahan / Villages

**List kelurahan per kecamatan:**

```
GET /api/v1/kelurahan?provinsi_id={prov_id}&kabupaten_id={kab_id}&kecamatan_id={kec_id}
GET /api/v1/villages?provinsi_id={prov_id}&kabupaten_id={kab_id}&kecamatan_id={kec_id}   ← English
```

| Parameter | Tipe | Required | Keterangan |
|-----------|------|----------|------------|
| `provinsi_id` (query) | string | ✅ | 2 digit provinsi ID |
| `kabupaten_id` (query) | string | ✅ | 4 digit kabupaten ID |
| `kecamatan_id` (query) | string | ✅ | 6 digit kecamatan ID |

**Response data:** Array of [Kelurahan](#kelurahan-1).

---

**Detail kelurahan:**

```
GET /api/v1/kelurahan/{id}
GET /api/v1/villages/{id}              ← English
```

| Parameter | Tipe | Keterangan |
|-----------|------|------------|
| `id` (path) | string | 10 digit, contoh: `3171010001` |

**Response data:** Object [Kelurahan](#kelurahan-1).

---

### Search

```
GET /api/v1/search?q={query}
```

| Parameter | Tipe | Required | Default | Keterangan |
|-----------|------|----------|---------|------------|
| `q` (query) | string | ✅ | - | Kata kunci pencarian |
| `level` (query) | string | ❌ | `all` | Filter level: `all`, `provinsi`, `kabupaten`, `kecamatan`, `kelurahan` |
| `limit` (query) | number | ❌ | 50 | Maksimal hasil (max: `TENRUSL_MAX_SEARCH_RESULTS`) |

**Response data:** Array of [SearchResult](#searchresult).

**Scoring:**
- Exact match: 100
- Starts with: 80
- Contains: 60
- Bonus untuk parent-child match

---

### Download

```
GET /api/v1/download/json
GET /api/v1/download/csv
GET /api/v1/download/ndjson
```

Mengunduh seluruh data wilayah dalam format yang dipilih. Response menggunakan `Content-Disposition: attachment`.

| Format | Content-Type |
|--------|-------------|
| `json` | `application/json` |
| `csv` | `text/csv` |
| `ndjson` | `application/x-ndjson` |

---

## Response Schemas

### Success Response

```json
{
  "success": true,
  "meta": {
    "app": "TenRusl API",
    "prefix": "TenRusl",
    "version": "1.0.1",
    "data_version": "v1.0.1",
    "endpoint": "/api/v1/provinsi",
    "language": "id",
    "cache": "HIT",
    "source": "static-json-shard"
  },
  "total": 38,
  "data": [ ... ]
}
```

| Field | Tipe | Keterangan |
|-------|------|------------|
| `success` | `true` | Selalu `true` untuk success |
| `meta.app` | string | Nama aplikasi |
| `meta.prefix` | string | Prefix aplikasi |
| `meta.version` | string | Versi API |
| `meta.data_version` | string | Versi data |
| `meta.endpoint` | string | Endpoint yang dipanggil |
| `meta.language` | string | Bahasa response (`id`/`en`) |
| `meta.cache` | `'HIT'` \| `'MISS'` \| `'BYPASS'` | Status cache |
| `meta.source` | string | Sumber data |
| `total` | number | Jumlah item dalam `data` (1 untuk detail) |
| `data` | array \| object | Data response |

### Error Response

```json
{
  "success": false,
  "error": {
    "code": "MISSING_PARAMETER",
    "message": "Parameter provinsi_id wajib diisi",
    "field": "provinsi_id",
    "hint": "Gunakan ID provinsi 2 digit"
  }
}
```

| Field | Tipe | Keterangan |
|-------|------|------------|
| `success` | `false` | Selalu `false` untuk error |
| `error.code` | string | Error code (lihat [Error Codes](#error-codes)) |
| `error.message` | string | Pesan error (sesuai bahasa) |
| `error.field` | string? | Field yang bermasalah |
| `error.hint` | string? | Saran perbaikan |
| `error.received` | string? | Nilai yang diterima |

### Entity Schemas

#### Provinsi

```json
{
  "id": "31",
  "kode": "31",
  "kode_tanpa_titik": "31",
  "nama": "DKI JAKARTA",
  "nama_normal": "dki jakarta",
  "level": "provinsi"
}
```

| Field | Tipe | Contoh |
|-------|------|--------|
| `id` | string | `"31"` |
| `kode` | string | `"31"` |
| `kode_tanpa_titik` | string | `"31"` |
| `nama` | string | `"DKI JAKARTA"` |
| `nama_normal` | string | `"dki jakarta"` |
| `level` | string | `"provinsi"` |

#### Kabupaten

```json
{
  "id": "3171",
  "kode": "31.71",
  "kode_tanpa_titik": "3171",
  "nama": "KOTA JAKARTA PUSAT",
  "nama_normal": "kota jakarta pusat",
  "level": "kabupaten",
  "jenis": "Kota",
  "provinsi_id": "31"
}
```

| Field | Tipe | Contoh |
|-------|------|--------|
| `id` | string | `"3171"` |
| `kode` | string | `"31.71"` |
| `kode_tanpa_titik` | string | `"3171"` |
| `nama` | string | `"KOTA JAKARTA PUSAT"` |
| `nama_normal` | string | `"kota jakarta pusat"` |
| `level` | string | `"kabupaten"` |
| `jenis` | `"Kabupaten"` \| `"Kota"` | `"Kota"` |
| `provinsi_id` | string | `"31"` |

#### Kecamatan

```json
{
  "id": "317101",
  "kode": "31.71.01",
  "kode_tanpa_titik": "317101",
  "nama": "MENTENG",
  "nama_normal": "menteng",
  "level": "kecamatan",
  "provinsi_id": "31",
  "kabupaten_id": "3171"
}
```

| Field | Tipe | Contoh |
|-------|------|--------|
| `id` | string | `"317101"` |
| `kode` | string | `"31.71.01"` |
| `kode_tanpa_titik` | string | `"317101"` |
| `nama` | string | `"MENTENG"` |
| `nama_normal` | string | `"menteng"` |
| `level` | string | `"kecamatan"` |
| `provinsi_id` | string | `"31"` |
| `kabupaten_id` | string | `"3171"` |

#### Kelurahan

```json
{
  "id": "3171010001",
  "kode": "31.71.01.1001",
  "kode_tanpa_titik": "3171010001",
  "nama": "MENTENG",
  "nama_normal": "menteng",
  "level": "kelurahan",
  "jenis": "Kelurahan",
  "provinsi_id": "31",
  "kabupaten_id": "3171",
  "kecamatan_id": "317101",
  "pos_code": "10310"
}
```

| Field | Tipe | Contoh |
|-------|------|--------|
| `id` | string | `"3171010001"` |
| `kode` | string | `"31.71.01.1001"` |
| `kode_tanpa_titik` | string | `"3171010001"` |
| `nama` | string | `"MENTENG"` |
| `nama_normal` | string | `"menteng"` |
| `level` | string | `"kelurahan"` |
| `jenis` | `"Kelurahan"` \| `"Desa"` | `"Kelurahan"` |
| `provinsi_id` | string | `"31"` |
| `kabupaten_id` | string | `"3171"` |
| `kecamatan_id` | string | `"317101"` |
| `pos_code` | string? | `"10310"` (opsional) |

#### SearchResult

```json
{
  "id": "31",
  "kode": "31",
  "nama": "DKI JAKARTA",
  "level": "provinsi",
  "score": 100,
  "highlight": "<mark>DKI JAKARTA</mark>",
  "path": "DKI JAKARTA"
}
```

| Field | Tipe | Keterangan |
|-------|------|------------|
| `id` | string | ID wilayah |
| `kode` | string | Kode wilayah |
| `nama` | string | Nama wilayah |
| `level` | string | Level wilayah |
| `score` | number | Skor kecocokan (0–100) |
| `highlight` | string | Nama dengan tag `<mark>` untuk highlight |
| `path` | string | Path hierarki (nama provinsi > kabupaten > ...) |

---

## Error Codes

| Code | HTTP Status | Keterangan |
|------|-------------|------------|
| `VALIDATION_ERROR` | 400 | Validasi input gagal |
| `MISSING_PARAMETER` | 400 | Parameter wajib tidak ada |
| `INVALID_PARAMETER` | 400 | Parameter tidak valid |
| `NOT_FOUND` | 404 | Endpoint atau data tidak ditemukan |
| `METHOD_NOT_ALLOWED` | 405 | HTTP method tidak diizinkan |
| `RATE_LIMITED` | 429 | Rate limit tercapai |
| `INTERNAL_ERROR` | 500 | Kesalahan internal server |

---

## Status Codes

| Status | Keterangan |
|--------|------------|
| `200` | Success |
| `304` | Not Modified (ETag match) |
| `400` | Bad Request (validasi gagal) |
| `404` | Not Found |
| `405` | Method Not Allowed |
| `429` | Too Many Requests (rate limited) |
| `500` | Internal Server Error |

---

## Contoh Penggunaan

### cURL

```bash
# List semua provinsi
curl http://localhost:3000/api/v1/provinsi

# Detail provinsi DKI Jakarta
curl http://localhost:3000/api/v1/provinsi/31

# Kabupaten di DKI Jakarta
curl http://localhost:3000/api/v1/kabupaten?provinsi_id=31

# Kecamatan di Jakarta Pusat
curl http://localhost:3000/api/v1/kecamatan?provinsi_id=31&kabupaten_id=3171

# Kelurahan di Menteng
curl http://localhost:3000/api/v1/kelurahan?provinsi_id=31&kabupaten_id=3171&kecamatan_id=317101

# Search dengan bahasa Inggris
curl "http://localhost:3000/api/v1/search?q=jakarta&language=en"

# Conditional request (ETag)
curl -H "If-None-Match: \"abc123\"" http://localhost:3000/api/v1/provinsi

# English endpoints
curl http://localhost:3000/api/v1/provinces
curl http://localhost:3000/api/v1/regencies?provinsi_id=31
```

### JavaScript / Fetch

```javascript
// List provinsi
const res = await fetch('http://localhost:3000/api/v1/provinsi');
const data = await res.json();

if (data.success) {
  console.log(`Total provinsi: ${data.total}`);
  data.data.forEach(p => console.log(p.nama));
}

// Search dengan limit
const search = await fetch('http://localhost:3000/api/v1/search?q=bandung&level=kabupaten&limit=10');
const results = await search.json();
```

---

## Catatan Teknis

- **Prefix API:** `/api/v1` — versi API terikat pada path.
- **ID Format:** Provinsi 2 digit, Kabupaten 4 digit, Kecamatan 6 digit, Kelurahan 10 digit. ID bersifat hierarkis — 4 digit pertama kabupaten = 2 digit provinsi induk.
- **Cache:** `HIT` jika data dari cache, `MISS` jika baru dimuat, `BYPASS` untuk health check.
- **Data Source:** `static-json-shard` — data dari file JSON statis yang di-shard per level dan parent.
