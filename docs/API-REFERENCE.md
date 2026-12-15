# API Reference — TenRusl v1 / schema 2

[README](../README.md) · [Architecture](ARCHITECTURE.md) · [Setup](SETUP.md)

Local base: `http://127.0.0.1:3000/api/v1`. Application `1.0.1`, legacy dataset `v1.0.1-canonical.1`; current local candidate `v1.0.1-canonical.5` (not approved). This is the canonical contract, not an assertion of public deployment.

## Stable endpoints (23 patterns including aliases)

| No | GET path relative to `/api/v1` | Required query |
|---:|---|---|
| 1 | `/` (also empty suffix) | — |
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
| 18 | `/regencies` | `province_id` or `provinsi_id` |
| 19 | `/regencies/:id` | — |
| 20 | `/districts` | `province_id`, `regency_id` (or canonical equivalents) |
| 21 | `/districts/:id` | — |
| 22 | `/villages` | `province_id`, `regency_id`, `district_id` (or canonical equivalents) |
| 23 | `/villages/:id` | — |

HEAD has no body. OPTIONS handles CORS. Unsupported methods return 405. Root API and `/meta` return metadata. Frontend `/` is HTML and is not an API endpoint.

## ID and parameters

All IDs are **strings**, not numbers. Province `62pp` (4 digits), regency `62pp1xxx` (8), district `62pp1xxx2xxx` (12), village `62pp1xxx2xxx3xxx` (16). Segments `xxx` cannot be `000`; actual existence checked independently. Do not convert `kode_kemendagri` or `kode_bps` into internal ID by stripping dots. Example chain `6201` → `62011001` → `620110012001` → `6201100120013001`. Detail accepts matching optional ancestor filters. List requires every ancestor in its hierarchy.

Common options: `lang=id|en|ar` (`language` alias), `cache=false|0` for bypass (`no-cache` legacy flag). Default language ID on Indonesian routes, EN on English aliases unless explicitly selected; `Accept-Language` may influence selection. `province_id`, `regency_id`, `district_id` are aliases of `provinsi_id`, `kabupaten_id`, `kecamatan_id`. Sending both aliases or duplicate/unknown params is rejected. Query keys and ID formats are strict.

Search accepts `q`, `level=all|provinsi|kabupaten|kecamatan|kelurahan` (English level aliases allowed), `limit` positive integer up to configured maximum (default 50), optional matching ancestor filters. `q` nonblank, maximum configured length (default 100). Searches official names, alias names, ID and official codes and postcode. List has no pagination; search limit is not pagination. Search `total` in public envelope counts returned items only; `meta.matched_total` reports the matched count for a completed search. Short/nonblank queries remain supported, but unscoped queries without a token of at least three characters can require a wide scan. Scope with `provinsi_id`, `kabupaten_id`, or `kecamatan_id` when possible. Default search resource budgets are 64 MiB, 150,000 rows and 8 seconds; exhaustion fails rather than returning partial success. Names may repeat; always use IDs and parent context.

```powershell
$base = 'http://127.0.0.1:3000/api/v1'
curl.exe -i "$base/provinsi/6201?lang=en"
curl.exe -i "$base/regencies?province_id=6201"
curl.exe -i "$base/kecamatan?provinsi_id=6201&kabupaten_id=62011001"
curl.exe -i "$base/kelurahan/6201100120013001"
curl.exe -i "$base/search?q=Aceh&limit=10"
```

## JSON contract

Success: `success: true`, `meta` (`app`, `prefix`, `version`, `data_version`, `endpoint`, `language`, `cache`, `source`), `total`, `data`. List/search data is array; detail/meta/health data is object. `total` equals array length or one for object. `cache` is `HIT`, `MISS` or `BYPASS`. `data` of a detail is a canonical record. Metadata can include localized presentation fields. Official names are unchanged.

| Field | Type / applies to |
|---|---|
| `id`, `nama`, `kode_lokal`, `kode_kemendagri`, `provinsi_id` | string, all levels |
| `nama_singkat_lain` | string array, all |
| `level` | canonical level string, all |
| `kode_bps` | string or null, all |
| `luas_wilayah_m2` | number or null, all |
| `ibu_kota`, `logo`, `dasar_hukum` | string or null, all |
| `tahun_berdiri`, `tahun_resmi` | number or null, all |
| `jenis` | enum string, kabupaten/kecamatan/kelurahan only |
| `kabupaten_id` | string, kabupaten and descendants |
| `kecamatan_id` | string, kecamatan and descendants |
| `kelurahan_id` | string, kelurahan only |
| `kode_pos` | string array or null, kelurahan only |
| `rukun_warga` | typed nested local-unit array or null, kelurahan only; see [Database](DATABASE.md) |

`null` means unknown/unavailable unless attested not applicable; `[]` is an empty collection, not automatically verified. Never invent unknown metadata. Record field counts: 14/16/17/20. Jenis kabupaten: `kabupaten`, `kota`, `kabupaten_administrasi`, `kota_administrasi`. Kecamatan: `kecamatan`, `distrik`, `kapanewon`, `kemantren`. Kelurahan: `desa`, `kelurahan`, `kalurahan`, `kampung`, `kampung_adat`, `gampong`, `nagari`, `pekon`, `nagori`, `kute`, `lembang`, `kepenghuluan`, `dusun`, `tiyuh`, `kampong`.

Search item fields: `id`, `kode_kemendagri`, `kode_bps`, `nama`, `nama_singkat_lain`, `level`, `score`, `path` (official code), `apiPath` (detail URL), `highlight` (plain text), `jenis` and parent IDs as applicable. Treat highlight as text, not HTML.

Actual canonical record from `data/provinsi.json` (detail `data` payload):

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

## Errors, caching and downloads

Error envelope `success: false`, `error.code`, `error.message` (may be absent on transport errors), optional validation detail. HTTP 400 invalid input, 403 denied preflight, 404 route/record missing, 405 method, 413 payload, 429 quota (`Retry-After`), 500 internal, 503 unavailable. Health degraded deliberately returns HTTP 503 with `success: true` and `data.status: degraded`; always check HTTP status. Healthy 200. Global preflight OPTIONS can return 204 even for an unknown API route; it does not prove route existence. Conditional GET 304 and HEAD responses have no body. `If-None-Match` with ETag supports revalidation; `Cache-Control: no-cache` triggers fresh application read, explicit bypass/no-store disables cache. Successful verified downloads provide SHA-256 `Content-Digest` and `Repr-Digest` in `sha-256=:<base64>:` form, with `Cache-Control` including `no-transform`. For cacheable pinned downloads, the weak ETag is derived from the approved object digest; explicit bypass or unpinned development removes it. HEAD/304 omit Content-Digest while retaining the representation digest. Do not confuse ETag with a cryptographic signature. Weighted rate limit default production budget 100 units/min per instance; search 5 (unscoped wide search 10, except province-level scope), lookup 3, download 20, other request 1. See [security](../SECURITY.md).

Downloads are streamed attachments, not API envelopes. JSON = object of level arrays; NDJSON = one canonical object per line; CSV = union of canonical fields, arrays encoded as JSON. Verify SHA-256 against the pinned release checksum and preserve ID/code/postcode columns as text in spreadsheets. Abort long downloads when no longer needed. Downloads are fully verified before response construction, then verified in blocks during transfer. A later storage mutation can interrupt an already started stream; discard partial output. Health is sampled readiness, not proof that every byte of every download is currently intact. Application host `/data/` and `/distribution-routing.json` are denied (404); raw distribution uses a separately configured immutable HTTPS origin. No arbitrary origin selection by query.

## Migration

Old ID 2/4/6/10 and fields `kode`, `kode_tanpa_titik`, `nama_normal`, `pos_code` are not accepted as the canonical contract. Use `kode_kemendagri`, `kode_bps`, `kode_lokal`, `nama_singkat_lain`, `kode_pos`. Map via reviewed official codes and registry; do not prefix or pad old IDs blindly. Update clients, types, fixtures and stored references before switching. Keep old immutable version only for rollback with matching old application; no claim of old API compatibility.

## Lookup extension and release availability

Machine-readable contract: [OpenAPI 3.1](openapi.yaml). `public/assets/openapi.json` is generated from it for the portal; `/api/v1/openapi.json` returns the pinned release artifact, not an unreviewed newer specification. A legacy release may return 503 for extension operations. Never interpret 503 as absence of a region.

| GET path | Parameter | Meaning |
|---|---|---|
| `/kode-pos` | `kode_pos` (five ASCII digits) | 1:N reviewed field attestations only; empty matches do not certify national absence |
| `/lookup` | `kode_kemendagri` (dotted canonical format) | canonical identity, explicitly unverified source scope |
| `/rukun-warga` | `kelurahan_id` | local units with coverage status; null is unknown, [] means an observed empty collection |
| `/rukun-warga/:id` | string ID `<village-id>:rw:<nomor>` | local unit detail |
| `/rukun-tetangga` | `rw_id` | nested RT under RW |
| `/rukun-tetangga/:id` | `<rw-id>:rt:<nomor>` | local unit detail |
| `/data-quality` | — | versioned coverage and provenance |
| `/versions` | — | configured pinned release only, not historical/staging discovery |
| `/openapi.json` | — | release OpenAPI document (raw JSON, not success envelope) |

Examples (availability depends on the active pinned version; response data is not fabricated):

```bash
curl --fail-with-body 'http://127.0.0.1:3000/api/v1/lookup?kode_kemendagri=11&lang=ar'
curl --fail-with-body 'http://127.0.0.1:3000/api/v1/kode-pos?kode_pos=10110'
curl --fail-with-body 'http://127.0.0.1:3000/api/v1/rukun-warga?kelurahan_id=6201100120013001'
curl --fail-with-body 'http://127.0.0.1:3000/api/v1/data-quality'
curl --fail-with-body 'http://127.0.0.1:3000/api/v1/versions'
```

Missing/invalid input: 400. Valid but absent identity: 404. Rate quota exhaustion: 429 with Retry-After; concurrent admission saturation: 503. Missing or unverifiable release artifact: 503. Do not retry 400; honor Retry-After and backoff for 429/503. Error text may use ID, EN or AR, but codes and official region names stay stable. JSON `Content-Language` and `Vary: Accept-Language` distinguish locale variants; raw download and OpenAPI documents are not translated. See [data quality](DATA-QUALITY.md) and [security](../SECURITY.md).

All production examples require verification against the actual staging origin; the local fixture suite is not proof of staging availability.


## Identity disambiguation and conditional requests

```bash
BASE=http://127.0.0.1:3000/api/v1
curl --fail-with-body "$BASE/kabupaten?provinsi_id=6213"
curl --fail-with-body "$BASE/kabupaten/62131001"
curl --fail-with-body "$BASE/kabupaten/62131019"
curl --fail-with-body "$BASE/search?q=Bogor&level=kabupaten&provinsi_id=6213&limit=10"
curl -I "$BASE/download/csv"
```

Both Bogor records have canonical name `Bogor`; the first has kind `kabupaten`, the second `kota`. Do not merge them or rewrite their canonical names. The dropdown uses type-specific labels and preserves the string IDs. Administrative variants remain under the same endpoint.

For conditional GET, copy the ETag returned by the same URL/locale and send `If-None-Match` with that exact value; a matching cacheable representation returns 304 without JSON body. `Content-Digest` applies to transferred GET bytes; `Repr-Digest` is also present on HEAD. Do not parse a digest as hexadecimal directly: the header encodes SHA-256 in base64. See [download and verification](../README.md#download-dan-integritas). The 23 stable route patterns plus 9 extension patterns are described by the [OpenAPI source](openapi.yaml); runtime OpenAPI reflects the active pinned snapshot, not a newer build.
