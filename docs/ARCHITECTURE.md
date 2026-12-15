# Arsitektur TenRusl — canonical schema 2

[README](../README.md) · [API reference](API-REFERENCE.md) · [Setup](SETUP.md)

## Data flow

```text
data/provinsi.json + data/{kabupaten,kecamatan,kelurahan}/<parent-id>.json
    + data/registry/{sources,ids,migrations}.json
    → normalize-ids / canonical validator
    → private .staging/data-*/normalized
    → immutable release generator
    → public/data/<version>/ (parent-index, search, controls, distribution)
    → storage provider + shared core (reader, cache, search, router, security)
    → Node / Worker / Pages / other adapter
    → REST v1 + public/index.html
```

Canonical is the only manually maintained dataset. Registry `sources.json` binds each canonical file to SHA-256 and records provenance; `ids.json` maps stable IDs to current official codes and status; `migrations.json` records evidence for changes. Registry does not certify government authorship. A parent move may require a new hierarchical ID and migration mapping; never silently recycle IDs. Consumer mapping of old IDs is not implemented as an HTTP redirect.

## Release layout

| Path relative to version | Purpose |
|---|---|
| `provinsi/index.json` | 38 province records |
| `kabupaten/<provinsi_id>/index.json` | Children per province |
| `kecamatan/<provinsi_id>/<kabupaten_id>/index.json` | Children per regency |
| `kelurahan/<provinsi_id>/<kabupaten_id>/<kecamatan_id>/index.json` | Children per district |
| `search/<provinsi_id>/<level>-<n>.json` | Candidate shard |
| `search/catalog.json` | Trigram Bloom signatures, shard inventory |
| `meta.json`, `manifest.json`, `checksum.json` | Version, counts, exact inventory and digests |
| `tree.json`, `download/` | Generated distribution objects |

Detail resolves parent prefix and looks up ID in the same list; no per-entity files. Search uses conservative trigram signatures to prune candidates, then bounded exact ranking and deterministic ID tie-break. Very short/general queries may visit many shards; budgets protect runtime. Cache identity is scoped to the configured release and checksum pin; canonical search results can be reused across locales, while response representations retain their language identity; checksum catalog and data payloads are verified on reader loads. No cross-instance shared memory cache.

## Runtime and trust boundaries

`src/core/types.ts` and `validator.ts` own canonical contract. `config.ts` owns limits, versions and environment parsing. `data-reader.ts` handles storage and integrity; `search.ts` handles ranking; `router.ts` dispatches canonical and alias URLs; `response.ts` owns serialization and caching; `security.ts` handles CORS, headers, rate, proxy trust, cancellation. Runtime adapters supply read/exists/open, not separate business logic. The Node adapter confines filesystem access; Worker uses ASSETS and a validated HTTPS origin routing snapshot. Vercel/Netlify use the origin for data. Pages/Worker package excludes oversized distribution objects.

An independently reviewed `TENRUSL_RELEASE_CHECKSUM_SHA256` binds the exact bytes of `checksum.json` to the deployment. Production/edge refuse missing or malformed pins. Reader verifies catalog, metadata version/schema/layout, then object digests. Pinned catalog can be memoized per instance; bypass and readiness re-read it. A self-generated candidate pin proves consistency, not official provenance or release authorization.

Downloads use a full SHA-256 preflight followed by fixed 256 KiB block verification during streaming. No successful response is created for a corrupt preflight/first block. Later mutation terminates the stream; the client must discard incomplete output and verify the final digest. This trades additional origin I/O and first-byte latency for integrity. `/api/v1/health` is a sampled readiness check, not a deep integrity scan or a separate liveness endpoint. Full offline validation of the release verifies all objects; monitor availability independently.

The application host rejects direct `/data/` and distribution-routing access; a separate immutable HTTPS origin can expose distribution files with its own CDN quotas. Origin bytes are checked against the pinned local release during packaging and deployment smoke. CORS is not authentication. Rate limiter is weighted per instance; WAF/CDN policy and global limits remain deployment responsibilities. See [security policy](../SECURITY.md).

The portal is generated from 28 JSON pages, one shared shell, and shared ID/EN/AR dictionary. Local external CSS/JS/SVG assets use exact inventory and CSP; RTL uses logical properties. `npm run frontend:build` regenerates HTML, catalog, OpenAPI, sitemap, manifest and inventory; `npm run frontend:check` rejects drift. No SQL/ORM is needed for the read-only hierarchy.

## Deployment state

Local Node HTTP and simulated edge adapters were exercised during remediation. Native Node 24, Vitest coverage, browsers, Cloudflare, Docker, hosted CI and live distribution remain acceptance gates. See [development gates](DEVELOPMENT.md). Adapter presence is not a production support guarantee.

## Data and publication boundaries

```mermaid
flowchart LR
  A[Official evidence and reviewed manifest] --> B[Normalize and compare]
  B --> C[Dry-run field patch and conflicts]
  C --> D[Operator approval and backup]
  D --> E[Canonical JSON and registry]
  E --> F[Private release builder]
  F --> G[Exact manifest and checksum]
  G --> H[Independent review and tests]
  H --> I[Immutable distribution]
  I --> J[Shared pinned reader]
  J --> K[API and generated portal]
```

Official code lookup, postal field attestations, local-unit scope and quality artifacts are optional versioned lookup extensions. They are not a fifth Kemendagri level. Canonical registry controls identity, provenance and migrations; `rukun_warga` contains typed nested RT. Reader validates parent, ID and digest. No runtime writes to canonical or immutable distribution. Search/cache are per-instance; ingress WAF limits are operational requirements, not implied by the fallback limiter. See [database](DATABASE.md), [quality](DATA-QUALITY.md), [deployment](DEPLOYMENT.md).


## Source versus build output

| Tracked input | Generated output |
|---|---|
| `frontend/pages/`, `frontend/shell.html`, `frontend/assets/`, `frontend/favicon.svg` | `public/` HTML, static assets, manifest, sitemap |
| `src/core/`, `adapters/`, `tsconfig.json` | `dist/` compiled Node/shared transport and Worker |
| `docs/openapi.yaml`, `src/core/i18n.ts`, `CHANGELOG.md` | Generated catalog, OpenAPI, changelog content and `src/core/frontend-inventory.ts` |
| `data/`, registry and release scripts | `.staging/` candidates, `public/data/<version>/` and deployment packages |

`npm run frontend:build` bootstraps the generated inventory before compilation. `frontend:check` is read-only. The home route does not load Playground; the Playground and download controllers consume same-origin API responses. `frontend/site.json` keeps canonical origin null until a real public domain is reviewed. Source ZIP uses an exact allowlist; deployment ZIP/output is a distinct product. No generated artifact or local `.env` should be tracked.

Application `1.0.1`, API prefix `/api/v1`, schema `2`, development dataset `v1.0.1-canonical.5` are independent identities. The current candidate is not an approved release. Changing OpenAPI, dataset or any bytes covered by the release checksum requires a fresh immutable version. Changing portal-only content (including this changelog) requires rebuilding frontend and deployment artifacts, not overwriting existing dataset bytes.
