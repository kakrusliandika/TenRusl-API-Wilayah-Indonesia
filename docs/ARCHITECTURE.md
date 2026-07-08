# Architecture Guide — TenRusl API Wilayah Indonesia

## Overview

TenRusl API adalah static JSON API untuk data wilayah Indonesia. Dirancang tanpa framework HTTP (Express/Fastify) — semua adapter menggunakan handler function mentah per runtime.

```
Request → Adapter → Router → DataReader → JSON Files
                                      ↓
                                  LRU Cache
```

## Core Principles

1. **JSON-first**: Data disimpan sebagai file JSON statis, bukan database
2. **Cache-first**: LRU cache dengan TTL mengurangi disk reads
3. **Multi-runtime**: Satu core library, banyak adapter
4. **Zero runtime dependency**: Hanya TypeScript compiler

## Architecture Layers

### 1. Adapters (`adapters/`)

Adapter adalah entry point per platform. Setiap adapter:
- Parse request headers dan query parameters
- Jalankan security checks (bot detection, CORS, rate limiting)
- Delegasi ke [`TenRuslRouter`](../src/core/tenrusl-router.ts:73)
- Merge security headers ke response
- Return response ke platform runtime

Adapter yang tersedia:
- [`adapters/node/index.ts`](../adapters/node/index.ts) — Node.js HTTP server
- [`adapters/bun/index.ts`](../adapters/bun/index.ts) — Bun fetch server
- [`adapters/deno/index.ts`](../adapters/deno/index.ts) — Deno.serve handler
- [`adapters/cloudflare-worker/index.ts`](../adapters/cloudflare-worker/index.ts) — CF Worker
- [`adapters/vercel/index.ts`](../adapters/vercel/index.ts) — Vercel serverless
- [`adapters/netlify/index.ts`](../adapters/netlify/index.ts) — Netlify function
- [`adapters/docker/server.ts`](../adapters/docker/server.ts) — Docker-specific server

### 2. Router ([`src/core/tenrusl-router.ts`](../src/core/tenrusl-router.ts))

Router menggunakan regex pattern matching, bukan framework routing:

```typescript
// Pattern routes defined at lines 32-67
const ROUTE_PATTERNS = [
  { pattern: /^\/api\/v1\/provinsi\/?$/, handler: 'provinsi_list' },
  { pattern: /^\/api\/v1\/provinsi\/(\d{2})\/?$/, handler: 'provinsi_detail' },
  // ... lebih banyak pattern
];
```

Flow request di router ([`handleRequest()`](../src/core/tenrusl-router.ts:87)):
1. Check ETag/If-None-Match → return 304 jika match
2. Match URL ke route pattern
3. Determine language (query `?lang=` atau Accept-Language)
4. Sanitize query parameters
5. Dispatch ke handler method
6. Build response dengan headers (Cache-Control, ETag, CORS)

### 3. Data Reader ([`src/core/tenrusl-data-reader.ts`](../src/core/tenrusl-data-reader.ts))

Membaca JSON shard files dari disk dengan caching:

```
public/data/v1.0.1/
├── provinsi/
│   └── index.json          # Semua provinsi
├── kabupaten/
│   ├── 11.json             # Kabupaten di Aceh
│   ├── 31.json             # Kabupaten di DKI Jakarta
│   └── ...                 # Per provinsi
├── kecamatan/
│   ├── 1101.json           # Kecamatan di kabupaten 1101
│   └── ...
└── kelurahan/
    ├── 110101.json         # Kelurahan di kecamatan 110101
    └── ...
```

Key methods:
- [`readWilayahList()`](../src/core/tenrusl-data-reader.ts:176) — Baca list per level
- [`readWilayahDetail()`](../src/core/tenrusl-data-reader.ts:228) — Baca detail by ID
- [`readAllForSearch()`](../src/core/tenrusl-data-reader.ts:335) — Baca semua data untuk search

### 4. Search Service ([`src/core/tenrusl-search.ts`](../src/core/tenrusl-search.ts))

Search engine dengan fuzzy matching:

1. Terima data dari [`readAllForSearch()`](../src/core/tenrusl-data-reader.ts:335)
2. Hitung score per entity menggunakan [`calculateScore()`](../src/core/tenrusl-search.ts:102)
3. Sort by score descending
4. Return top N results dengan highlight

Score rules:
- Exact match nama → 100 points
- Starts with query → 80 points
- Contains query → 60 points
- Match di kata pertama → +20 bonus
- Level weighting (provinsi > kabupaten > kecamatan > kelurahan)

### 5. Cache System ([`src/core/tenrusl-cache.ts`](../src/core/tenrusl-cache.ts))

LRU cache dengan TTL:

```typescript
interface CacheOptions {
  maxSize?: number;      // Max entries (default: 1000)
  ttl?: number;          // TTL dalam ms (default: 300000 = 5 menit)
  cleanupInterval?: number;
}
```

- Cache key: `level:parent_id` atau `level:id` untuk detail
- Hit → return cached data + `X-TenRusl-Cache: HIT`
- Miss → read from disk, cache, return + `X-TenRusl-Cache: MISS`
- `?no-cache` → bypass cache

### 6. Validation ([`src/core/tenrusl-validator.ts`](../src/core/tenrusl-validator.ts))

Validasi input di setiap boundary:
- [`validateId()`](../src/core/tenrusl-validator.ts:63) — Format ID per level
- [`validateSearchQuery()`](../src/core/tenrusl-validator.ts:333) — Query length, level param
- [`validateParentChild()`](../src/core/tenrusl-validator.ts:143) — Relasi parent-child
- [`validateLanguage()`](../src/core/tenrusl-validator.ts:419) — Language code

### 7. Security ([`src/core/tenrusl-security.ts`](../src/core/tenrusl-security.ts))

Security layer di setiap request:
- Sanitization: [`sanitizeString()`](../src/core/tenrusl-security.ts:21), [`sanitizeSearchQuery()`](../src/core/tenrusl-security.ts:37), [`sanitizeId()`](../src/core/tenrusl-security.ts:54)
- Rate limiting: [`RateLimiter`](../src/core/tenrusl-security.ts:117) class dengan sliding window
- CORS: [`isOriginAllowed()`](../src/core/tenrusl-security.ts:297)
- Bot detection: [`isBotRequest()`](../src/core/tenrusl-security.ts:1019)
- Path traversal: [`detectPathTraversal()`](../src/core/tenrusl-security.ts:727)
- Security headers: [`getSecurityHeaders()`](../src/core/tenrusl-security.ts:253)

## Request Flow

```
Client Request
    ↓
[Adapter] parseQuery() + headersToRecord()
    ↓
[Security] isBotRequest() → block if bot
[Security] runSecurityChecks() → rate limit, method, CORS, path traversal
    ↓
[Router] handleRequest()
    ├── Check ETag/If-None-Match → 304 if match
    ├── matchRoute() → regex pattern match
    ├── determineLanguage()
    ├── sanitizeQuery()
    └── routeToHandler()
         ├── handleProvinsiList() → DataReader.readWilayahList()
         ├── handleKabupatenList() → validateParentChild() + DataReader
         ├── handleSearch() → DataReader.readAllForSearch() + SearchService
         └── ... (other handlers)
              ↓
         [Response] buildSuccessResponse() / buildErrorResponse()
              ↓
         [Cache-Control] + [ETag] headers
              ↓
         [Adapter] merge security headers → send response
```

## Data Pipeline

Source data (`data/`) → normalize → validate → generate shards → `public/data/v1.0.1/`

```bash
npm run build:data
# Equivalen:
# tenrusl:normalize-ids → tenrusl:normalize-names → tenrusl:generate-shards
# → tenrusl:generate-tree → tenrusl:generate-manifest → tenrusl:generate-checksum
# → tenrusl:validate-shards
```

## Configuration

[`loadConfig()`](../src/core/tenrusl-config.ts:494) merges:
1. Default values ([`DEFAULT_CONFIG`](../src/core/tenrusl-config.ts))
2. Environment-specific overrides ([`getConfigForEnvironment()`](../src/core/tenrusl-config.ts:436))
3. Environment variables ([`loadEnvConfig()`](../src/core/tenrusl-config.ts:128))
4. Runtime platform overrides ([`getPlatformConfigOverride()`](../src/core/tenrusl-platform.ts:198))
5. Custom overrides passed to [`createConfig()`](../src/core/tenrusl-config.ts:344)
