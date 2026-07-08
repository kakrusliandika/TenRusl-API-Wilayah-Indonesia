# Development Guide — TenRusl API Wilayah Indonesia

Panduan untuk developer yang ingin berkontribusi atau memodifikasi API.

---

## Daftar Isi

- [Development Workflow](#development-workflow)
- [Scripts dan Commands](#scripts-dan-commands)
- [Data Pipeline](#data-pipeline)
- [Testing](#testing)
- [Project Structure](#project-structure)
- [Menambah Endpoint Baru](#menambah-endpoint-baru)
- [Menambah Adapter Baru](#menambah-adapter-baru)
- [Code Quality](#code-quality)
- [Contribution Guidelines](#contribution-guidelines)

---

## Development Workflow

### Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start dev server
npm run dev

# 3. Buka browser/curl
curl http://localhost:3000/api/v1/health
```

### Typical Loop

```
Edit code → Typecheck → Test → Commit
```

```bash
npm run typecheck    # pastikan tidak ada TypeScript error
npm test             # jalankan semua test
git add . && git commit -m "feat: description"
```

---

## Scripts dan Commands

### Development

| Command | Keterangan |
|---------|------------|
| `npm run dev` | Jalankan server lokal dengan tsx (hot reload) |
| `npm run build` | TypeScript type-check (`tsc --noEmit`) |
| `npm run lint` | TypeScript type-check (alias `build`) |
| `npm run typecheck` | TypeScript type-check (alias `build`) |

### Data Pipeline

| Command | Keterangan |
|---------|------------|
| `npm run build:data` | Full pipeline: normalize → generate → validate |
| `npm run validate:data` | Validasi JSON shards saja |

**Individual data steps:**

| Command | Keterangan |
|---------|------------|
| `npm run tenrusl:normalize-ids` | Normalisasi ID wilayah |
| `npm run tenrusl:normalize-names` | Normalisasi nama wilayah |
| `npm run tenrusl:validate-ids` | Validasi konsistensi ID |
| `npm run tenrusl:validate-codes` | Validasi format kode |
| `npm run tenrusl:generate-shards` | Generate JSON shards per parent |
| `npm run tenrusl:generate-tree` | Generate tree.json |
| `npm run tenrusl:generate-manifest` | Generate manifest.json |
| `npm run tenrusl:generate-checksum` | Generate checksum file |
| `npm run tenrusl:validate-shards` | Validasi hasil shards |

### Testing

| Command | Keterangan |
|---------|------------|
| `npm test` | Jalankan semua test |
| `npm run test:watch` | Test dalam watch mode |
| `npm run test:api` | Integration test: API endpoints |
| `npm run test:security` | Unit test: security module |
| `npm run test:headers` | Integration test: HTTP headers |
| `npm run test:i18n` | Unit test: internationalization |
| `npm run test:cache` | Integration test: caching |
| `npm run test:data` | Integration test: data validity |
| `npm run test:shards` | Integration test: shard structure |

### Quality

| Command | Keterangan |
|---------|------------|
| `npm run quality-gate` | Jalankan quality gate checks |
| `npm run check:secrets` | Scan repository untuk secrets |
| `npm run check:filesize` | Cek file size berlebihan |

### Deployment

| Command | Platform |
|---------|----------|
| `npm run deploy:vercel` | Vercel |
| `npm run deploy:netlify` | Netlify |
| `npm run deploy:cloudflare` | Cloudflare Workers |
| `npm run deploy:deno` | Deno Deploy |
| `npm run docker:build` | Docker image |
| `npm run docker:run` | Docker container |

### SQL Generation (opsional)

| Command | Keterangan |
|---------|------------|
| `npm run tenrusl:build-sql` | Full SQL pipeline |
| `npm run tenrusl:generate-sql-schema` | Generate SQL schema |
| `npm run tenrusl:generate-sql-shards` | Generate SQL data shards |
| `npm run tenrusl:generate-sql-indexes` | Generate SQL indexes |
| `npm run tenrusl:validate-sql-output` | Validasi SQL output |

---

## Data Pipeline

### Alur Data

```
data/*.json (source)
    │
    ├── tenrusl:normalize-ids     ← standarisasi format ID
    ├── tenrusl:normalize-names   ← standarisasi nama (uppercase, trim)
    ├── tenrusl:validate-ids      ← validasi konsistensi ID
    ├── tenrusl:validate-codes    ← validasi format kode
    │
    ├── tenrusl:generate-shards   ← pecah per parent ID → public/data/v1.0.1/
    ├── tenrusl:generate-tree     ← buat tree.json (hierarki lengkap)
    ├── tenrusl:generate-manifest ← buat manifest.json
    ├── tenrusl:generate-checksum ← buat checksum
    │
    └── tenrusl:validate-shards   ← validasi hasil akhir
```

### Source Data

Source data ada di [`data/`](../data/):
- [`data/provinsi.json`](../data/provinsi.json)
- [`data/kabupaten.json`](../data/kabupaten.json)
- [`data/kecamatan.json`](../data/kecamatan.json)
- [`data/kelurahan.json`](../data/kelurahan.json)

### Generated Data

Output di [`public/data/v1.0.1/`](../public/data/v1.0.1/). Jangan edit file ini langsung — selalu rebuild dari source.

### Kapan Rebuild?

- Source data berubah (edit di `data/`)
- Script generate berubah
- ID format berubah

```bash
npm run build:data
```

---

## Testing

### Stack

- **Vitest** — test runner
- **Globals mode** — `describe`, `it`, `expect` tersedia tanpa import
- **Coverage:** v8 provider, output ke `text`, `json`, `html`

### Konfigurasi

[`vitest.config.ts`](../vitest.config.ts):

- `globals: true` — tidak perlu import `describe`/`it`
- `environment: 'node'`
- `testTimeout: 30000` (30 detik)
- `concurrent: false` — test berjalan sekuensial

### Test Structure

```
tests/
├── unit/                          ← Unit tests (isolated, mock dependencies)
│   ├── tenrusl-config.test.ts     ← Config loading & validation
│   ├── tenrusl-i18n.test.ts       ← Translation & language detection
│   ├── tenrusl-minimal.test.ts    ← Smoke test
│   ├── tenrusl-response.test.ts   ← Response builder
│   ├── tenrusl-router.test.ts     ← Router logic
│   ├── tenrusl-search.test.ts     ← Search scoring & filtering
│   ├── tenrusl-security.test.ts   ← Security functions
│   └── tenrusl-validator.test.ts  ← Input validation
└── integration/                   ← Integration tests (use real router)
    ├── tenrusl-api.test.ts        ← Endpoint response tests
    ├── tenrusl-cache.test.ts      ← Cache behavior
    ├── tenrusl-data.test.ts       ← Data validity & integrity
    ├── tenrusl-headers.test.ts    ← HTTP headers
    └── tenrusl-shards.test.ts     ← Shard file structure
```

### Menulis Test

```typescript
// tests/unit/tenrusl-example.test.ts

describe('ModuleName', () => {
  it('should do something', () => {
    // Arrange
    const input = 'test';

    // Act
    const result = myFunction(input);

    // Assert
    expect(result).toBe('expected');
  });
});
```

Karena `globals: true`, tidak perlu import `describe`/`it`/`expect`.

### Menjalankan Test Spesifik

```bash
# Jalankan satu file
npx vitest run tests/unit/tenrusl-validator.test.ts

# Jalankan test yang match pattern
npx vitest run --grep "validateId"

# Watch mode untuk satu file
npx vitest tests/unit/tenrusl-validator.test.ts
```

---

## Project Structure

```
├── src/core/                  ← Core library (runtime-agnostic)
│   ├── tenrusl-cache.ts       ← LRU cache dengan TTL
│   ├── tenrusl-config.ts      ← Config loading & validation
│   ├── tenrusl-data-reader.ts ← File-based data reader
│   ├── tenrusl-errors.ts      ← Error classes & helpers
│   ├── tenrusl-geo-language.ts ← Geo-level localization
│   ├── tenrusl-i18n.ts        ← Translation & language detection
│   ├── tenrusl-platform.ts    ← Platform abstraction layer
│   ├── tenrusl-response.ts    ← Response builders
│   ├── tenrusl-router.ts      ← Main router (all endpoints)
│   ├── tenrusl-search.ts      ← Fuzzy search dengan scoring
│   ├── tenrusl-security.ts    ← Security functions (CORS, rate limit, etc)
│   ├── tenrusl-types.ts       ← TypeScript types & interfaces
│   ├── tenrusl-validator.ts   ← Input validation
│   └── utils/
│       ├── cache-control.ts   ← Cache-Control header helper
│       └── etag.ts            ← ETag generation & matching
│
├── adapters/                  ← Platform-specific adapters
│   ├── node/index.ts          ← Node.js http adapter
│   ├── bun/index.ts           ← Bun adapter
│   ├── deno/index.ts          ← Deno adapter
│   ├── cloudflare-worker/     ← Cloudflare Workers
│   ├── cloudflare-pages/      ← Cloudflare Pages
│   ├── vercel/index.ts        ← Vercel serverless
│   ├── netlify/index.ts       ← Netlify Functions
│   └── docker/server.ts       ← Docker entrypoint
│
├── data/                      ← Source data (JSON)
├── public/data/v1.0.1/        ← Generated shards (runtime)
├── scripts/                   ← Build & validation scripts
├── tests/                     ← Test files
├── docs/                      ← Documentation
└── config/                    ← Config templates (nginx, etc)
```

### Arsitektur Lapisan

```
Adapters (I/O) → Router (logic) → DataReader (data) → Cache → JSON Files
```

- **Core** (`src/core/`) — Tidak bergantung pada platform. Tidak ada import dari `node:*`, `bun:*`, atau `deno:*`.
- **Adapters** (`adapters/`) — Translate platform-specific request/response ke format yang dimengerti core.

---

## Menambah Endpoint Baru

1. **Tambah route pattern** di [`src/core/tenrusl-router.ts`](../src/core/tenrusl-router.ts:32) — array `ROUTE_PATTERNS`.

2. **Tambah handler case** di [`routeToHandler()`](../src/core/tenrusl-router.ts:239) — switch case.

3. **Implementasikan handler** — method private di class `TenRuslRouter`.

4. **Tambah validasi** di [`src/core/tenrusl-validator.ts`](../src/core/tenrusl-validator.ts) jika ada parameter baru.

5. **Tambah type** di [`src/core/tenrusl-types.ts`](../src/core/tenrusl-types.ts) jika ada response type baru.

6. **Tambah test** di `tests/unit/` atau `tests/integration/`.

7. **Update docs** — tambah endpoint di [`docs/API-REFERENCE.md`](./API-REFERENCE.md).

---

## Menambah Adapter Baru

1. Buat folder `adapters/{platform}/index.ts`.
2. Implementasikan fungsi yang meng-convert platform request ke parameter [`TenRuslRouter.handleRequest()`](../src/core/tenrusl-router.ts:87):
   - `method: string`
   - `url: string`
   - `headers: Record<string, string | string[] | undefined>`
   - `query: Record<string, string | undefined>`
3. Convert response `{ status, headers, body }` ke format platform.
4. Lihat adapter existing (misal [`adapters/node/index.ts`](../adapters/node/index.ts)) sebagai referensi.

---

## Code Quality

### Quality Gate

```bash
npm run quality-gate
```

Script ini menjalankan serangkaian checks otomatis sebelum commit.

### Secret Scanning

```bash
npm run check:secrets
```

Scan repository untuk API keys, tokens, dan secrets yang tidak sengaja ter-commit.

### File Size Check

```bash
npm run check:filesize
```

Cek file yang terlalu besar untuk repository.

### Type Safety

```bash
npm run typecheck
```

Semua code harus lolos `tsc --noEmit` tanpa error. TypeScript strict mode aktif.

---

## Contribution Guidelines

1. Fork repository.
2. Buat branch dari `main`.
3. Pastikan `npm run typecheck` lolos.
4. Pastikan `npm test` lolos.
5. Jalankan `npm run quality-gate` sebelum commit.
6. Buat PR dengan deskripsi jelas.

### Commit Convention

Gunakan prefix:
- `feat:` — fitur baru
- `fix:` — perbaikan bug
- `docs:` — dokumentasi
- `refactor:` — refactor tanpa perubahan behavior
- `test:` — tambah/perbaiki test
- `chore:` — maintenance

### File Naming

- Core modules: `tenrusl-{module}.ts`
- Test files: `tenrusl-{module}.test.ts`
- Scripts: `tenrusl-{action}.mjs`
