# Setup Guide — TenRusl API Wilayah Indonesia

Panduan instalasi dan konfigurasi untuk development lokal dan production.

---

## Daftar Isi

- [Prerequisites](#prerequisites)
- [Instalasi Lokal](#instalasi-lokal)
- [Konfigurasi Environment Variables](#konfigurasi-environment-variables)
- [Menjalankan Server](#menjalankan-server)
- [Docker](#docker)
- [Data Prerequisite](#data-prerequisite)
- [Platform Deployment](#platform-deployment)
- [Troubleshooting](#troubleshooting)

---

## Prerequisites

| Tool | Versi Minimum | Keterangan |
|------|---------------|------------|
| Node.js | 18+ | Runtime utama (LTS: 20+) |
| npm | 8+ | Package manager |
| Git | 2+ | Version control |

**Runtime alternatif (opsional):**

| Runtime | Versi | Keterangan |
|---------|-------|------------|
| Bun | 1.0+ | Alternative runtime, faster startup |
| Deno | 1.38+ | Secure runtime |

---

## Instalasi Lokal

### 1. Clone Repository

```bash
git clone https://github.com/username/tenrusl-api-wilayah-indonesia.git
cd tenrusl-api-wilayah-indonesia
```

### 2. Install Dependencies

```bash
npm install
```

Project ini zero runtime dependency. `npm install` hanya menginstall devDependencies (TypeScript, Vitest, tsx).

### 3. Setup Environment Variables

```bash
copy .env.example .env
```

Edit `.env` sesuai kebutuhan. Lihat [Konfigurasi Environment Variables](#konfigurasi-environment-variables).

### 4. Build Data Pipeline

Data wilayah sudah tersedia di [`public/data/v1.0.1/`](../public/data/v1.0.1/). Jika perlu rebuild dari source data:

```bash
npm run build:data
```

Pipeline ini menjalankan: normalize IDs → normalize names → generate shards → generate tree → generate manifest → generate checksum → validate shards.

### 5. Jalankan Server

```bash
npm run dev
```

Server berjalan di `http://localhost:3000`.

---

## Konfigurasi Environment Variables

### Required

Tidak ada environment variable yang wajib di-set. Semua memiliki default.

### Server

| Variable | Default | Keterangan |
|----------|---------|------------|
| `PORT` | `3000` | Port server |
| `NODE_ENV` | `production` | Environment mode |

### API

| Variable | Default | Keterangan |
|----------|---------|------------|
| `TENRUSL_VERSION` | `1.0.1` | Versi API |
| `TENRUSL_DATA_VERSION` | `v1.0.1` | Versi data |
| `TENRUSL_DATA_DIR` | `./public/data/v1.0.1` | Path ke data JSON shards |
| `TENRUSL_PUBLIC_DIR` | `./public` | Path ke public directory |

### Cache

| Variable | Default | Keterangan |
|----------|---------|------------|
| `TENRUSL_CACHE_ENABLED` | `true` | Enable/disable LRU cache |
| `TENRUSL_CACHE_TTL` | `3600` | Cache TTL dalam detik (1 jam) |
| `TENRUSL_CACHE_MAX_SIZE` | `1000` | Maximum cache entries |

### Security

| Variable | Default | Keterangan |
|----------|---------|------------|
| `TENRUSL_MAX_QUERY_LENGTH` | `100` | Maximum query string length |
| `TENRUSL_MAX_SEARCH_RESULTS` | `50` | Maximum search results |
| `TENRUSL_CORS_ENABLED` | `true` | Enable/disable CORS |
| `TENRUSL_CORS_ORIGINS` | `*` | Allowed origins (comma-separated) |
| `TENRUSL_RATE_LIMIT_ENABLED` | `false` | Enable/disable rate limiting |
| `TENRUSL_RATE_LIMIT_MAX_REQUESTS` | `100` | Max requests per window |
| `TENRUSL_RATE_LIMIT_WINDOW_MS` | `60000` | Rate limit window (ms, 1 menit) |

### Logging

| Variable | Default | Keterangan |
|----------|---------|------------|
| `LOG_LEVEL` | `info` | Log level: `debug`, `info`, `warn`, `error` |

### Cloudflare (opsional)

| Variable | Default | Keterangan |
|----------|---------|------------|
| `CF_ACCOUNT_ID` | - | Cloudflare Account ID |
| `CF_API_TOKEN` | - | Cloudflare API Token |

---

## Menjalankan Server

### Node.js (default)

```bash
# Development (dengan hot reload via tsx)
npm run dev

# Production
npm run start:node
```

### Bun

```bash
npm run start:bun
# atau
bun run adapters/bun/index.ts
```

### Deno

```bash
deno run --allow-net --allow-read adapters/deno/index.ts
```

### Verifikasi

```bash
curl http://localhost:3000/api/v1/health
```

Response yang diharapkan:

```json
{
  "success": true,
  "meta": { ... },
  "total": 1,
  "data": {
    "status": "healthy",
    "version": "1.0.1"
  }
}
```

---

## Docker

### Build & Run

```bash
# Build image
npm run docker:build

# Run container
npm run docker:run
```

Atau dengan docker-compose:

```bash
docker-compose up -d
```

### Docker Compose Services

| Service | Port | Keterangan |
|---------|------|------------|
| `api` | `3000` | TenRusl API server |
| `nginx` | `80`, `443` | Nginx reverse proxy (opsional) |

### Docker Environment

Docker Compose sudah meng-include environment variables default. Untuk override, buat file `.env` di root project.

### Health Check

Docker Compose mengkonfigurasi health check otomatis:

```
wget --no-verbose --tries=1 --spider http://localhost:3000/api/v1/health
```

Interval: 30s, timeout: 3s, retries: 3, start period: 5s.

---

## Data Prerequisite

Data wilayah harus tersedia di [`public/data/v1.0.1/`](../public/data/v1.0.1/) sebelum server bisa melayani request data.

### Struktur Data

```
public/data/v1.0.1/
├── provinsi/
│   └── index.json
├── kabupaten/
│   ├── 11.json      ← kabupaten di provinsi 11
│   ├── 12.json
│   └── ...
├── kecamatan/
│   ├── 1101.json    ← kecamatan di kabupaten 1101
│   └── ...
├── kelurahan/
│   ├── 110101.json  ← kelurahan di kecamatan 110101
│   └── ...
├── meta.json
├── manifest.json
└── tree.json
```

### Rebuild Data

Jika source data berubah (file di [`data/`](../data/)):

```bash
npm run build:data
```

Untuk validasi saja tanpa rebuild:

```bash
npm run validate:data
```

---

## Platform Deployment

### Vercel

```bash
npm run deploy:vercel
```

Adapter: [`adapters/vercel/index.ts`](../adapters/vercel/index.ts).

### Netlify

```bash
npm run deploy:netlify
```

Adapter: [`adapters/netlify/index.ts`](../adapters/netlify/index.ts). Konfigurasi di [`netlify.toml`](../netlify.toml).

### Cloudflare Workers / Pages

```bash
npm run deploy:cloudflare
```

Adapter: [`adapters/cloudflare-worker/index.ts`](../adapters/cloudflare-worker/index.ts).

### Deno Deploy

```bash
npm run deploy:deno
```

Adapter: [`adapters/deno/index.ts`](../adapters/deno/index.ts).

### Fly.io

Konfigurasi di [`fly.toml`](../fly.toml). Adapter: [`adapters/flyio/README.md`](../adapters/flyio/README.md).

### Render

Konfigurasi di [`render.yaml`](../render.yaml). Adapter: [`adapters/render/README.md`](../adapters/render/README.md).

### Railway

Konfigurasi di [`railway.json`](../railway.json). Adapter: [`adapters/railway/README.md`](../adapters/railway/README.md).

### VPS + Nginx

Adapter: [`adapters/vps-nginx/README.md`](../adapters/vps-nginx/README.md). Contoh konfigurasi Nginx: [`config/nginx.conf.example`](../config/nginx.conf.example).

### Koyeb

Adapter: [`adapters/koyeb/README.md`](../adapters/koyeb/README.md).

---

## Troubleshooting

### Server tidak mau start

**Symptom:** `Error: Cannot find module` atau `ERR_MODULE_NOT_FOUND`.

**Fix:** Pastikan dependencies ter-install:
```bash
npm install
```

### Data tidak ditemukan (404 untuk semua endpoint data)

**Symptom:** Semua endpoint data mengembalikan 404, tapi `/api/v1/health` berhasil.

**Fix:** Pastikan data tersedia:
```bash
ls public/data/v1.0.1/provinsi/index.json
npm run build:data
```

### Port sudah digunakan

**Symptom:** `Error: listen EADDRINUSE: address already in use :::3000`.

**Fix:** Ganti port di `.env`:
```
PORT=3001
```

Atau matikan proses yang menggunakan port 3000.

### TypeScript error saat build

**Symptom:** `tsc --noEmit` menghasilkan error.

**Fix:**
```bash
npm run typecheck
```

Periksa error dan perbaiki. Pastikan TypeScript version compatible:
```bash
npx tsc --version
```

### Docker build gagal

**Symptom:** `COPY failed` atau `npm ci` gagal di Docker.

**Fix:** Pastikan `package-lock.json` ada dan up-to-date:
```bash
npm install
docker-compose build --no-cache
```
