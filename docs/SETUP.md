# Setup — clean checkout and local candidate

[README](../README.md) · [Development](DEVELOPMENT.md) · [Deployment](DEPLOYMENT.md)

## Prerequisites

- Git, Node.js 24.x (CI pins 24.22.3), npm 11–12 (CI pins 12.0.1). Use the exact lockfile and project install-script policy.
- Python 3.12 and Playwright 1.57.0 plus all three browser engines for native browser tests; Docker, Bun and Deno only for their native gates.
- Canonical `data/` and `frontend/` must exist. `public/`, `dist/` and generated inventory are not required on clone. Use the root directory, not an obsolete API folder.

## Windows PowerShell

```powershell
git clone https://github.com/kakrusliandika/TenRusl-API-Wilayah-Indonesia.git
Set-Location TenRusl-API-Wilayah-Indonesia
node -v
npm -v
npm ci --include=dev --strict-peer-deps --engine-strict --strict-allow-scripts --legacy-peer-deps=false --force=false
npm run frontend:build
npm run validate:canonical
$env:NODE_ENV = 'development'
$env:TENRUSL_DATA_VERSION = 'v1.0.1-canonical.5'
Remove-Item Env:TENRUSL_RELEASE_CHECKSUM_SHA256 -ErrorAction SilentlyContinue
# Only create the candidate if it does not already exist.
if (-not (Test-Path "public/data/$env:TENRUSL_DATA_VERSION")) {
  npm run data:publish -- --version $env:TENRUSL_DATA_VERSION --compatibility-verified --allow-local-checksum
  if ($LASTEXITCODE -ne 0) { throw 'Candidate build failed' }
}
npm run data:validate-shards -- --version $env:TENRUSL_DATA_VERSION
if ($LASTEXITCODE -ne 0) { throw 'Invalid candidate' }
npm run dev
```

## Linux/macOS Bash

```bash
set -e
git clone https://github.com/kakrusliandika/TenRusl-API-Wilayah-Indonesia.git
cd TenRusl-API-Wilayah-Indonesia
node -v
npm -v
npm ci --include=dev --strict-peer-deps --engine-strict --strict-allow-scripts --legacy-peer-deps=false --force=false
npm run frontend:build
npm run validate:canonical
export NODE_ENV=development TENRUSL_DATA_VERSION=v1.0.1-canonical.5
unset TENRUSL_RELEASE_CHECKSUM_SHA256
if [ ! -e "public/data/$TENRUSL_DATA_VERSION" ]; then
  npm run data:publish -- --version "$TENRUSL_DATA_VERSION" --compatibility-verified --allow-local-checksum
fi
npm run data:validate-shards -- --version "$TENRUSL_DATA_VERSION"
npm run dev
```

Open `http://localhost:3000/` or request `http://127.0.0.1:3000/api/v1/health` and `/api/v1/provinsi/6201` in a second terminal. `npm run build` followed by `npm start` starts compiled Node. Stop with Ctrl+C. Existing invalid snapshots must be preserved for investigation or archived; do not overwrite an immutable version. The publication command above is local-only and assumes compatibility review of the candidate; never use the flag to approve production.

## Environment and trust

See [.env.example](../.env.example) for defaults. Export environment in the shell or copy the template to an ignored `.env` for local Node (`Copy-Item .env.example .env` or `cp .env.example .env`, only if absent). The npm data/gate scripts use the exported process environment, not automatically `.env`. Real environment takes precedence over Node's `.env` loader. Prefer clean shell exports for tests; do not package `.env`. For pinned local extension testing after shard validation:

```powershell
$env:TENRUSL_RELEASE_CHECKSUM_SHA256 = (Get-FileHash "public/data/$env:TENRUSL_DATA_VERSION/checksum.json" -Algorithm SHA256).Hash.ToLowerInvariant()
npm run data:validate-shards -- --version $env:TENRUSL_DATA_VERSION --sha256 $env:TENRUSL_RELEASE_CHECKSUM_SHA256
```

```bash
export TENRUSL_RELEASE_CHECKSUM_SHA256="$(node -p "require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync('public/data/'+process.env.TENRUSL_DATA_VERSION+'/checksum.json')).digest('hex')")"
npm run data:validate-shards -- --version "$TENRUSL_DATA_VERSION" --sha256 "$TENRUSL_RELEASE_CHECKSUM_SHA256"
```

Restart the server to use new environment values. This locally computed digest tests bytes; it is **not** independent approval. Without a pin, lookup/data-quality/versions/OpenAPI extension operations can return 503. Production/edge require explicit version and independently reviewed checksum, active rate limiting and correct origin; see [Deployment](DEPLOYMENT.md).

## Private candidate and approved publication

To prepare a new release, choose a fresh version (do not reuse an existing snapshot), build with `npm run build:data -- --version "$FRESH_VERSION" --stage-only`, and use the actual printed stage path with `npm run data:validate-shards -- --stage "$RELEASE_STAGE"`. Review coverage, canonical parity, compatibility and all release evidence. Only after independent approval, publish using `npm run build:data -- --stage "$RELEASE_STAGE" --publish --compatibility-verified --sha256 "$APPROVED_SHA256"`. These variables must be supplied by the operator. `--allow-local-checksum` and an external pin are mutually exclusive. Do not publish public artifacts from a local test.

See [data quality](DATA-QUALITY.md) for official reference intake and [development](DEVELOPMENT.md) for native testing. [Deployment](DEPLOYMENT.md) is the operational authority for origin, Worker/Pages, Docker, provider packaging and rollback.
