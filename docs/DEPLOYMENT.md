# Deployment & release acceptance — Cloudflare first

[Setup](SETUP.md) · [Development](DEVELOPMENT.md) · [Security](../SECURITY.md) · [Architecture](ARCHITECTURE.md)

## Release lifecycle and inputs

Application 1.0.1, API v1, schema 2, local candidate `v1.0.1-canonical.5`. These are different identities. Production is not approved by this repository. Prepare a fresh immutable release, validate parity, exact inventory and SHA-256, independently review data provenance, compatibility, security and native evidence. Approve the exact checksum catalog bytes, not merely a version string. Use [Setup publication procedure](SETUP.md#private-candidate-and-approved-publication). Never overwrite a published version or copy the runtime pin from the remote origin. Keep previous application/release/origin/checksum for rollback.

Set these values in build **and runtime** where required; examples below assume the shell variables contain independently reviewed values (PowerShell uses `$env:NAME`).

| Variable | Contract |
|---|---|
| `NODE_ENV` | production for production Node |
| `TENRUSL_DATA_VERSION` | Explicit selected release |
| `TENRUSL_RELEASE_CHECKSUM_SHA256` | Approved lowercase 64-hex SHA-256 of `checksum.json` |
| `TENRUSL_ASSET_ORIGIN` | Explicit immutable HTTPS root, separate from application; required for edge/remote adapters |
| `TENRUSL_PUBLIC_DIR`, `TENRUSL_DATA_DIR` | Local Node/Bun/Deno paths; default `public/` and versioned data |
| `TENRUSL_RATE_LIMIT_ENABLED` | true in production/edge |
| `TENRUSL_TRUSTED_PROXY_CIDRS` | Only actual trusted peers, empty by default |
| `TENRUSL_DEPLOY_BUILD_RELEASE` | `1` permits private rebuild if snapshot absent; still requires matching reviewed pin |

No provider token in source, build arguments, public assets or evidence. The pin is a public digest, not a credential, but must be independently controlled. Build from clean source using [Setup](SETUP.md); do not deploy a working directory ZIP. Validate the actual target's artifact limits, CPU, memory and costs before provisioning. Provider presence in repo is not proof of hosted support.

## Separate distribution origin

```bash
npm run frontend:build
# Supply reviewed TENRUSL_DATA_VERSION and TENRUSL_RELEASE_CHECKSUM_SHA256 first.
node scripts/build-deployment.mjs origin
```

Output `.staging/distribution-origin/` contains `data/<version>/...`, not source canonical. Host only approved output at a separate immutable HTTPS origin with exact bytes, correct MIME, no redirects, access/abuse policy and cache rules. Large download/tree objects remain on distribution origin; application routes deny direct `/data/` and routing manifest access. Validate origin separately from application smoke. If the local snapshot is absent, packaging may use `TENRUSL_DEPLOY_BUILD_RELEASE=1` to reproduce a private candidate against the existing approved pin; it cannot approve or publish automatically. See [static CDN](../adapters/static-cdn/README.md).

## Cloudflare Workers and Pages

The Worker uses `adapters/cloudflare-worker/index.ts`, ASSETS binding, `.staging/worker-public` and `run_worker_first`. Pages advanced mode bundles `_worker.js` from `adapters/cloudflare-pages/index.ts` in `.staging/pages-public`. Local assets include runtime shards; distribution routing maps oversized objects to the validated origin. Keep provider asset limits under review using the official [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) documentation. Preserve exact bytes/CSP; no provider HTML mutation. Staging and production variables are explicitly supplied; shell exports alone do not populate Worker bindings.

```bash
npm run frontend:build
node scripts/build-deployment.mjs worker
node scripts/build-deployment.mjs pages
npm run typecheck:cloudflare
npm run deploy:cloudflare:dry-run -- --env staging --var "TENRUSL_DATA_VERSION:$TENRUSL_DATA_VERSION" --var "TENRUSL_RELEASE_CHECKSUM_SHA256:$TENRUSL_RELEASE_CHECKSUM_SHA256" --var "TENRUSL_ASSET_ORIGIN:$TENRUSL_ASSET_ORIGIN"
```

Dry run is not deployment. Only an authorized operator may publish reviewed artifacts to a configured staging environment. Production requires separate approval and native smoke evidence. Configure WAF/CDN ingress limits, TLS, trusted client identity, connection/search/download budgets and origin isolation. Per-instance application rate limit is not global. Do not expose unapproved raw artifacts or use a candidate local pin as production approval.

## Node, Docker and self-hosting

Node serves compiled output using `npm run build` then `npm start` with a matching immutable release under `public/data/<version>/`. Use a process supervisor, restricted service account, read-only artifacts, trusted ingress and graceful shutdown. For local Compose, supply reviewed version/pin first (also used as Docker build args):

```bash
docker compose config
docker compose build
docker compose up -d
docker compose ps
```

Dockerfile builds from explicit source inputs, generates the snapshot and validates its pin; the runtime image contains only needed Node/shared transport and public artifacts. Runtime still needs the pin injected independently. `docker compose --profile proxy up -d` adds local Nginx, fixed private peer trust, loopback host ports. Stop with `docker compose down`. Pin approved base image digest using `TENRUSL_NODE_IMAGE` where required; do not bake secrets. The provided Nginx config is an HTTP example, not turnkey TLS. See [VPS guide](../adapters/vps-nginx/README.md).

## Other runtimes and providers

| Target | Build/start or artifact | Guide / caveat |
|---|---|---|
| Bun | `npm run start:bun` | Local public/data; native smoke `verify:native -- --bun` |
| Deno | `npm run start:deno` | Local `deno.json` least privilege; fixed port 3000; remote deploy task intentionally fails |
| Vercel | `node scripts/build-deployment.mjs vercel` | `.vercel/output`, Node function + static; explicit remote origin/pin |
| Netlify | `node scripts/build-deployment.mjs netlify` | `.staging/netlify-public`, edge adapter; no HTML processing |
| Fly.io | Docker image | [Fly.io](../adapters/flyio/README.md) |
| Koyeb | Docker image | [Koyeb](../adapters/koyeb/README.md) |
| Railway | Dockerfile | [Railway](../adapters/railway/README.md) |
| Render | Dockerfile | [Render](../adapters/render/README.md) |

For Vercel/Netlify, configure build/runtime variables externally (including approved origin) and use provider's preview/staging before production. Vercel Build Output API is generated by the packager; Netlify publish path and edge function declaration are in `netlify.toml` and adapter. Do not assume static-only CDN serves the dynamic REST API. Build frontend before direct packaging commands. For Bun/Deno use real process environment, not an assumed automatic `.env` loader. Deno permissions restrict read to `./public` and network to configured task address; change task only with a reviewed permission update.

## Validation, CI and rollback

```bash
npm run data:validate-shards -- --version "$TENRUSL_DATA_VERSION" --sha256 "$TENRUSL_RELEASE_CHECKSUM_SHA256"
npm run verify:native -- --node --docker --bun --deno --version "$TENRUSL_DATA_VERSION"
npm run check:deployment -- --version "$TENRUSL_DATA_VERSION" --live-origin "$TENRUSL_EDGE_ORIGIN"
```

Use an actual authorized application origin, not the static data origin. Validator checks the configured distribution separately, including bytes/digests, plus application HTTP smoke, versions, conditional requests, security headers and downloads. Stale staged outputs need regeneration, not suppression. CI uses `TENRUSL_STAGING_DATA_VERSION`, `TENRUSL_STAGING_CHECKSUM_SHA256`, `TENRUSL_ASSET_ORIGIN`, `TENRUSL_EDGE_ORIGIN` in the protected staging environment. The optional workflow-dispatch edge job on main verifies an already configured staging deployment; no automatic deploy/promotion. Configure protection rules in GitHub separately. Candidate CI pin is test-only.

Require all mandatory gates, official reference reconciliation, security review, native runtime/browser/coverage, hosted CI evidence and authorized staging benchmark. Use `npm run test:load -- --origin "$TENRUSL_EDGE_ORIGIN" --authorize-load --downloads --report .staging/load.json` on controlled staging only. Record commit, version, digest, artifact identity, provider, latency/error/resource metrics and reviewer. Collect server memory independently. Production approval is manual and evidence-based. Do not treat BLOCKED as PASS.

Rollback rehearsals: retain the previous approved immutable app image/artifact, version, checksum and origin. Switch all together; clear/restart incompatible instance caches, verify health, meta, representative region/alias/search, 404, CSP, HEAD/GET digest and full downloads. Observe error rate and resource usage before traffic cutover. Never repair an immutable release in place; a correction requires a new version. Rollback has not been native/live verified in this documentation patch.
