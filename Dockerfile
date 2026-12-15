# TenRusl API — Node/Docker canonical runtime, JSON-first immutable release.
# Pin TENRUSL_NODE_IMAGE to the approved image digest in CI for bit-for-bit base identity.
ARG TENRUSL_NODE_IMAGE=node:24.22.3-bookworm-slim
FROM ${TENRUSL_NODE_IMAGE} AS builder
WORKDIR /app
ARG TENRUSL_DATA_VERSION
ARG TENRUSL_RELEASE_CHECKSUM_SHA256
# A clean lockfile is required; no --force / legacy peer dependency bypass.
COPY package.json package-lock.json tsconfig.json ./
RUN npm install --global npm@12.0.1
RUN npm ci --include=dev --strict-peer-deps --engine-strict --strict-allow-scripts --legacy-peer-deps=false --force=false
# Explicit source inputs only. No COPY . ., archive, .git, raw SQL or secrets.
COPY src/core/types.ts src/core/platform.ts src/core/config.ts src/core/i18n.ts src/core/geo-language.ts src/core/errors.ts src/core/validator.ts src/core/cache.ts src/core/data-reader.ts src/core/search.ts src/core/security.ts src/core/response.ts src/core/router.ts ./src/core/
COPY src/core/utils/cache-control.ts src/core/utils/etag.ts ./src/core/utils/
COPY adapters/node/index.ts ./adapters/node/index.ts
COPY adapters/cloudflare-worker/index.ts ./adapters/cloudflare-worker/index.ts
COPY scripts/normalize-ids.mjs scripts/normalize-names.mjs scripts/generate-json-shards.mjs scripts/generate-json-tree.mjs scripts/generate-json-manifest.mjs scripts/generate-json-checksum.mjs scripts/validate-json-shards.mjs scripts/build-frontend.mjs ./scripts/
# Canonical hierarchy and provenance are builder-only inputs for release parity.
COPY data/provinsi.json ./data/provinsi.json
COPY data/kabupaten/ ./data/kabupaten/
COPY data/kecamatan/ ./data/kecamatan/
COPY data/kelurahan/ ./data/kelurahan/
COPY data/registry/sources.json data/registry/ids.json data/registry/migrations.json ./data/registry/
COPY CHANGELOG.md ./CHANGELOG.md
COPY docs/openapi.yaml ./docs/openapi.yaml
COPY frontend/ ./frontend/
# Build an isolated validated candidate from source, not a public release publication.
RUN node -e "if(!/^v[0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*)?$/.test(process.env.TENRUSL_DATA_VERSION||'')||! /^[a-f0-9]{64}$/.test(process.env.TENRUSL_RELEASE_CHECKSUM_SHA256||''))throw Error('Explicit release version and approved checksum required')" \
    && node --input-type=module -e "import fs from 'node:fs'; import {tenruslBuildRelease} from './scripts/generate-json-shards.mjs'; const stage=await tenruslBuildRelease({version:process.env.TENRUSL_DATA_VERSION,'stage-only':true}); fs.mkdirSync('public/data',{recursive:true}); fs.renameSync(stage.release,'public/data/'+stage.version); fs.rmSync(stage.root,{recursive:true,force:true});" \
    && node scripts/validate-json-shards.mjs --version "${TENRUSL_DATA_VERSION}" --sha256 "${TENRUSL_RELEASE_CHECKSUM_SHA256}" && npm run build:node && test -f dist/adapters/node/index.js

FROM ${TENRUSL_NODE_IMAGE} AS production
WORKDIR /app
ARG TENRUSL_DATA_VERSION
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    TENRUSL_DATA_VERSION=${TENRUSL_DATA_VERSION} \
    TENRUSL_PUBLIC_DIR=/app/public \
    TENRUSL_CACHE_ENABLED=true \
    TENRUSL_CACHE_MAX_BYTES=33554432 \
    TENRUSL_RATE_LIMIT_ENABLED=true
# Runtime uses only Node built-ins; no dev dependency tree or source files.
# cloudflare-worker/index.js is the shared Fetch transport imported by Node,
# emitted transitively by build:node. No independent Worker build is required.
# Supply the approved (public digest) pin at runtime; do not bake credentials.
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/dist/src/core/ ./dist/src/core/
COPY --from=builder /app/dist/adapters/node/ ./dist/adapters/node/
COPY --from=builder /app/dist/adapters/cloudflare-worker/ ./dist/adapters/cloudflare-worker/
COPY --from=builder /app/public/ ./public/
# Root-owned read-only artifacts; official Node image supplies uid/gid 1000.
USER node
EXPOSE 3000
STOPSIGNAL SIGTERM
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||'3000')+'/api/v1/health',{signal:AbortSignal.timeout(4000)}).then(tenruslResponse=>process.exit(tenruslResponse.status===200?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "dist/adapters/node/index.js"]
