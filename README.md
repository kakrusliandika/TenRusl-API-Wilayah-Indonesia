# TenRusl API Wilayah Indonesia

API publik untuk data wilayah Indonesia — provinsi, kabupaten/kota, kecamatan, kelurahan/desa.

**v1.0.1** · JSON-first, cache-first, multi-runtime, zero-framework.

## Fitur

- 38 provinsi, ~500+ kabupaten, ~7.000+ kecamatan, ~83.000+ kelurahan
- Multi-runtime: Node.js, Bun, Deno, Cloudflare Workers/Pages, Vercel, Netlify, Docker, Fly.io, Railway, Render, Koyeb, VPS+Nginx
- Zero dependency runtime (hanya TypeScript)
- LRU cache dengan TTL configurable
- ETag + conditional response (304 Not Modified)
- I18n: 10 bahasa (id, en, ar, zh-CN, ko, ja, de, fr, hi, th)
- Security headers (CSP, HSTS, X-Content-Type-Options, X-Frame-Options)
- Rate limiting, CORS, bot detection, path traversal protection
- Search dengan fuzzy matching dan scoring

## Quick Start

```bash
git clone https://github.com/kakrusliandika/TenRusl-API-Wilayah-Indonesia.git
cd TenRusl-API-Wilayah-Indonesia
npm install

# Generate data shards (wajib sebelum pertama kali)
npm run build:data

# Jalankan development server
npm run dev
# API tersedia di http://localhost:3000
```

## Struktur Folder

```
TenRusl-API-Wilayah-Indonesia/
├── src/core/                   # Core modules (13 files)
│   ├── tenrusl-router.ts       # Request routing & handlers
│   ├── tenrusl-config.ts       # Configuration loader & merge
│   ├── tenrusl-data-reader.ts  # JSON shard reader + LRU cache
│   ├── tenrusl-search.ts       # Search engine (fuzzy + scoring)
│   ├── tenrusl-validator.ts    # Input validation (IDs, queries)
│   ├── tenrusl-security.ts     # Security: sanitize, rate limit, CORS
│   ├── tenrusl-response.ts     # Response builders (success/error/304)
│   ├── tenrusl-errors.ts       # Error classes & safe error factories
│   ├── tenrusl-cache.ts        # LRU cache implementation
│   ├── tenrusl-i18n.ts         # Translation (10 bahasa)
│   ├── tenrusl-geo-language.ts # Level names & display
│   ├── tenrusl-platform.ts     # Platform detection & adapter config
│   ├── tenrusl-types.ts        # TypeScript types & interfaces
│   └── utils/
│       ├── etag.ts             # DJB2 hash ETag generation
│       └── cache-control.ts    # Cache-Control header builder
├── adapters/                   # Platform adapters (10+)
│   ├── node/index.ts           # Node.js HTTP server
│   ├── bun/index.ts            # Bun server
│   ├── deno/index.ts           # Deno.serve handler
│   ├── cloudflare-worker/      # CF Worker fetch handler
│   ├── cloudflare-pages/       # CF Pages Functions
│   ├── vercel/index.ts         # Vercel serverless function
│   ├── netlify/index.ts        # Netlify function
│   ├── docker/server.ts        # Docker-specific server
│   └── ...                     # Fly.io, Railway, Render, Koyeb, VPS
├── data/                       # Source JSON (4 files)
│   ├── provinsi.json
│   ├── kabupaten.json
│   ├── kecamatan.json
│   └── kelurahan.json
├── public/data/v1.0.1/         # Generated JSON shards (output)
├── scripts/                    # Data processing scripts
│   ├── tenrusl-generate-json-shards.mjs
│   ├── tenrusl-validate-json-shards.mjs
│   └── ...                     # 20+ utility scripts
├── tests/
│   ├── integration/            # Integration tests (5 files)
│   └── unit/                   # Unit tests (6 files)
├── docs/                       # Documentation
├── .env.example                # Environment variable template
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── Dockerfile                  # Multi-stage Docker build
└── docker-compose.yml
```

## API Endpoints

Base URL: `/api/v1`

| Method | Endpoint | Query | Description |
|--------|----------|-------|-------------|
| `GET` | `/api/v1/` | — | API info |
| `GET` | `/api/v1/health` | — | Health check |
| `GET` | `/api/v1/meta` | — | Metadata & version |
| `GET` | `/api/v1/provinsi` | — | Semua provinsi |
| `GET` | `/api/v1/provinsi/:id` | — | Detail provinsi (2 digit) |
| `GET` | `/api/v1/provinces` | — | EN alias |
| `GET` | `/api/v1/provinces/:id` | — | EN alias |
| `GET` | `/api/v1/kabupaten` | `?provinsi_id=XX` | Kabupaten di provinsi |
| `GET` | `/api/v1/kabupaten/:id` | — | Detail kabupaten (4 digit) |
| `GET` | `/api/v1/regencies` | `?provinsi_id=XX` | EN alias |
| `GET` | `/api/v1/regencies/:id` | — | EN alias |
| `GET` | `/api/v1/kecamatan` | `?kabupaten_id=XXXX` | Kecamatan di kabupaten |
| `GET` | `/api/v1/kecamatan/:id` | — | Detail kecamatan (6 digit) |
| `GET` | `/api/v1/districts` | `?kabupaten_id=XXXX` | EN alias |
| `GET` | `/api/v1/districts/:id` | — | EN alias |
| `GET` | `/api/v1/kelurahan` | `?kecamatan_id=XXXXXX` | Kelurahan di kecamatan |
| `GET` | `/api/v1/kelurahan/:id` | — | Detail kelurahan (10 digit) |
| `GET` | `/api/v1/villages` | `?kecamatan_id=XXXXXX` | EN alias |
| `GET` | `/api/v1/villages/:id` | — | EN alias |
| `GET` | `/api/v1/search` | `?q=keyword` | Cari wilayah |
| `GET` | `/api/v1/download/json` | — | Download JSON |
| `GET` | `/api/v1/download/csv` | — | Download CSV |
| `GET` | `/api/v1/download/ndjson` | — | Download NDJSON |

### Query Parameters

| Param | Description | Example |
|-------|-------------|---------|
| `?lang=en` | Response bahasa Inggris | `/api/v1/provinsi?lang=en` |
| `?no-cache` | Skip cache | `/api/v1/provinsi?no-cache` |
| `?q=keyword` | Search keyword | `/api/v1/search?q=bandung` |
| `?level=provinsi` | Search level filter | `/api/v1/search?q=a&level=kabupaten` |

### Response Format

**Success:**
```json
{
  "success": true,
  "meta": {
    "app": "TenRusl Wilayah Indonesia Edge API",
    "version": "1.0.1",
    "data_version": "v1.0.1",
    "endpoint": "/api/v1/provinsi",
    "language": "id",
    "cache": "HIT",
    "source": "static-json"
  },
  "total": 38,
  "data": [
    {
      "id": "11",
      "kode": "11",
      "kode_tanpa_titik": "11",
      "nama": "ACEH (NAD)",
      "nama_normal": "Aceh (nad)",
      "level": "provinsi"
    }
  ]
}
```

**Error:**
```json
{
  "success": false,
  "error": {
    "code": "MISSING_PARAMETER",
    "message": "Parameter provinsi_id wajib diisi",
    "field": "provinsi_id"
  }
}
```

### ID Format

| Level | Format | Length | Example |
|-------|--------|--------|---------|
| Provinsi | `XX` | 2 digit | `32` (Jawa Barat) |
| Kabupaten | `XXXX` | 4 digit | `3204` (Kab. Bandung) |
| Kecamatan | `XXXXXX` | 6 digit | `320401` (Cibiru) |
| Kelurahan | `XXXXXXXXXX` | 10 digit | `3204012001` |

### Contoh Penggunaan

```bash
# Semua provinsi
curl http://localhost:3000/api/v1/provinsi

# Kabupaten di Jawa Barat
curl http://localhost:3000/api/v1/kabupaten?provinsi_id=32

# Detail kecamatan
curl http://localhost:3000/api/v1/kecamatan/320401

# Search bandung
curl http://localhost:3000/api/v1/search?q=bandung

# Bahasa Inggris
curl http://localhost:3000/api/v1/provinces?lang=en
```

```javascript
// Fetch API
const res = await fetch('/api/v1/provinsi');
const { success, data } = await res.json();

// Search
const search = await fetch('/api/v1/search?q=bandung&lang=en');
const { data: results } = await search.json();
```

## Environment Variables

Salin `.env.example` ke `.env` dan sesuaikan:

```bash
cp .env.example .env
```

| Variable | Default | Required | Description |
|----------|---------|----------|-------------|
| `PORT` | `3000` | No | Server port |
| `NODE_ENV` | `production` | No | Environment mode |
| `TENRUSL_DATA_DIR` | `./public/data/v1.0.1` | Yes | Data directory path |
| `TENRUSL_CACHE_ENABLED` | `true` | No | Enable LRU cache |
| `TENRUSL_CACHE_TTL` | `3600` | No | Cache TTL (seconds) |
| `TENRUSL_CACHE_MAX_SIZE` | `1000` | No | Max cache entries |
| `TENRUSL_MAX_QUERY_LENGTH` | `100` | No | Max search query length |
| `TENRUSL_MAX_SEARCH_RESULTS` | `50` | No | Max search results |
| `TENRUSL_CORS_ENABLED` | `true` | No | Enable CORS |
| `TENRUSL_CORS_ORIGINS` | `*` | No | Allowed origins (comma-separated or `*`) |
| `TENRUSL_RATE_LIMIT_ENABLED` | `false` | No | Enable rate limiting |
| `TENRUSL_RATE_LIMIT_MAX_REQUESTS` | `100` | No | Max requests per window |
| `TENRUSL_RATE_LIMIT_WINDOW_MS` | `60000` | No | Rate limit window (ms) |
| `LOG_LEVEL` | `info` | No | Log level (debug/info/warn/error) |

## Scripts & Commands

### Development

| Command | Description |
|---------|-------------|
| `npm run dev` | Jalankan development server (tsx watch) |
| `npm run build` | Type check (tsc --noEmit) |
| `npm test` | Jalankan semua test (vitest) |
| `npm run test:watch` | Test dalam watch mode |

### Data Pipeline

| Command | Description |
|---------|-------------|
| `npm run build:data` | Generate semua data shards dari source |
| `npm run validate:data` | Validasi integritas JSON shards |
| `npm run tenrusl:normalize-ids` | Normalisasi ID format |
| `npm run tenrusl:normalize-names` | Normalisasi nama wilayah |
| `npm run tenrusl:generate-shards` | Generate JSON shards ke `public/data/` |
| `npm run tenrusl:generate-tree` | Generate tree structure |
| `npm run tenrusl:generate-manifest` | Generate manifest.json |
| `npm run tenrusl:validate-ids` | Validasi konsistensi ID |
| `npm run tenrusl:validate-codes` | Validasi format kode |

### Quality

| Command | Description |
|---------|-------------|
| `npm run quality-gate` | Jalankan semua quality checks |
| `npm run check:secrets` | Deteksi credential/sensitive data |
| `npm run check:filesize` | Validasi ukuran file untuk edge runtime |

### Test Specific

| Command | Description |
|---------|-------------|
| `npm run test:api` | Integration test: API endpoints |
| `npm run test:data` | Integration test: data validity |
| `npm run test:cache` | Integration test: cache behavior |
| `npm run test:headers` | Integration test: HTTP headers |
| `npm run test:security` | Unit test: security module |
| `npm run test:i18n` | Unit test: internationalization |
| `npm run test:shards` | Integration test: JSON shards |

## Deployment

### Docker

```bash
# Build & run
docker build -t tenrusl-api .
docker run -p 3000:3000 tenrusl-api

# Atau dengan docker-compose
docker-compose up -d
```

### Platform-Specific

| Platform | Command | Config File |
|----------|---------|-------------|
| Node.js | `npm run start:node` | — |
| Bun | `npm run start:bun` | — |
| Deno | `deployctl deploy --project=tenrusl-api adapters/deno/index.ts` | `deno.json` |
| Cloudflare Workers | `npm run deploy:cloudflare` | `wrangler.jsonc` |
| Vercel | `npm run deploy:vercel` | `vercel.json` |
| Netlify | `npm run deploy:netlify` | `netlify.toml` |
| Fly.io | `fly deploy` | `fly.toml` |
| Railway | Connect GitHub repo | `railway.json` |
| Render | Connect GitHub repo | `render.yaml` |

### Data Prerequisite

Generate data shards sebelum deploy:

```bash
npm run build:data
```

Ini menghasilkan file JSON shards di `public/data/v1.0.1/` yang dibaca oleh API saat runtime.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Language | TypeScript 5.3+ (strict mode, ES2022, NodeNext) |
| Runtime | Node.js 18+, Bun, Deno, Cloudflare Workers |
| Framework | None (custom zero-dependency router) |
| Data | Static JSON files (sharded by provinsi) |
| Cache | In-memory LRU with TTL |
| Testing | Vitest |
| Build | tsc |

## Security

- **HTTP Headers**: CSP, HSTS, X-Content-Type-Options, X-Frame-Options, X-XSS-Protection
- **Input Validation**: ID format validation, query length limits, search sanitization
- **Rate Limiting**: Configurable per-IP rate limiting with sliding window
- **CORS**: Configurable allowed origins with wildcard support
- **Bot Detection**: Block 27+ known bot patterns
- **Path Traversal Protection**: Detect and block directory traversal attempts
- **Safe Errors**: No stack traces in production responses

Lihat [SECURITY.md](SECURITY.md) untuk detail keamanan.

## License

[MIT](LICENSE)
